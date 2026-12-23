import path from 'path'
import sharp from 'sharp'
import { describe, expect, it, vi } from 'vitest'

import manifest from '@/app/manifest'

// next-intl's navigation needs the Next.js runtime; the manifest only uses SITE_NAME from lib/seo
vi.mock('@/i18n/navigation', () => ({ getPathname: vi.fn() }))

describe('web app manifest', () => {
  it('has every declared icon in public/, at its declared size', async () => {
    const icons = manifest().icons ?? []
    expect(icons.map((i) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']))
    for (const icon of icons) {
      const { width, height } = await sharp(path.resolve('public', `.${icon.src}`)).metadata()
      expect(`${width}x${height}`).toBe(icon.sizes)
    }
  })
})
