import 'server-only'

import { lookup } from 'node:dns/promises'
import http from 'node:http'
import https from 'node:https'
import { isIP, type LookupFunction } from 'node:net'

/**
 * Reads title, image and price from a shop's product page (Open Graph / JSON-LD),
 * so the couple can paste a link instead of typing details.
 *
 * Guards against server-side request forgery: http(s) only, standard ports, every
 * connection's resolved address must be public (checked at connect time), 3 redirects
 * max, 5 s timeout, 1.5 MB cap.
 */

export type LinkPreview = { title?: string; image?: string; price?: number; description?: string }

function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase()
    if (v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80')) return true
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
    return mapped ? isPrivateAddress(mapped[1]!) : false
  }
  const [a, b] = ip.split('.').map(Number) as [number, number]
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  )
}

function assertAllowedUrl(url: URL) {
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Only http(s) links')
  if (url.port && !['80', '443'].includes(url.port)) throw new Error('Unsupported port')
  if (url.username || url.password) throw new Error('Credentials in URL')
}

/** DNS lookup that refuses private addresses: runs at connect time, so DNS rebinding can't slip past it. */
const publicLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true })
    .then((addresses) => {
      const bad = addresses.find((a) => isPrivateAddress(a.address))
      if (!addresses.length || bad) return callback(new Error('Address not allowed'), '', 0)
      if (options.all) return (callback as unknown as (e: null, a: typeof addresses) => void)(null, addresses)
      callback(null, addresses[0]!.address, addresses[0]!.family)
    })
    .catch((err: NodeJS.ErrnoException) => callback(err, '', 0))
}

function get(url: URL): Promise<{ status: number; location?: string; contentType: string; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const host = url.hostname.replace(/^\[|\]$/g, '')
    if (isIP(host) && isPrivateAddress(host)) return reject(new Error('Address not allowed'))
    const req = (url.protocol === 'https:' ? https : http).get(
      url,
      {
        lookup: publicLookup,
        timeout: 5000,
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; WeddingPlannerLinkPreview/1.0)', Accept: 'text/html' },
      },
      (res) => {
        const chunks: Buffer[] = []
        let size = 0
        res.on('data', (chunk: Buffer) => {
          size += chunk.length
          if (size > 1_500_000) return res.destroy()
          chunks.push(chunk)
        })
        const done = () =>
          resolve({ status: res.statusCode ?? 0, location: res.headers.location, contentType: String(res.headers['content-type'] ?? ''), body: Buffer.concat(chunks) })
        res.on('end', done)
        res.on('close', done)
        res.on('error', reject)
      },
    )
    req.on('timeout', () => req.destroy(new Error('Timed out')))
    req.on('error', reject)
  })
}

async function fetchHtml(start: string) {
  let url = new URL(start)
  for (let hop = 0; hop < 4; hop++) {
    assertAllowedUrl(url)
    const res = await get(url)
    if (res.status >= 300 && res.status < 400 && res.location) {
      url = new URL(res.location, url)
      continue
    }
    if (res.status < 200 || res.status >= 300 || !res.contentType.includes('html')) return { html: '', url }
    return { html: res.body.toString('utf8'), url }
  }
  throw new Error('Too many redirects')
}

const decode = (s: string) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .trim()

function meta(html: string, key: string) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*>`, 'i')
  const tag = html.match(re)?.[0]
  const content = tag?.match(/content=["']([^"']*)["']/i)?.[1]
  return content ? decode(content) : undefined
}

function jsonLdPrice(html: string): number | undefined {
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    const found = m[1]!.match(/"price"\s*:\s*"?(\d+(?:[.,]\d+)?)/)
    if (found) return Number(found[1]!.replace(',', '.'))
  }
  return undefined
}

export async function fetchLinkPreview(rawUrl: string): Promise<LinkPreview> {
  const { html, url } = await fetchHtml(rawUrl)
  if (!html) return {}
  const title = meta(html, 'og:title') ?? decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? '')
  const imageRaw = meta(html, 'og:image') ?? meta(html, 'twitter:image')
  const priceRaw = meta(html, 'product:price:amount') ?? meta(html, 'og:price:amount')
  const price = priceRaw ? Number(priceRaw.replace(',', '.')) : jsonLdPrice(html)
  let image: string | undefined
  try {
    image = imageRaw ? new URL(imageRaw, url).toString() : undefined
    if (image && !/^https?:/.test(image)) image = undefined
  } catch {
    image = undefined
  }
  return {
    title: title?.slice(0, 140) || undefined,
    description: meta(html, 'og:description')?.slice(0, 600),
    image,
    price: price !== undefined && Number.isFinite(price) && price >= 0 ? price : undefined,
  }
}
