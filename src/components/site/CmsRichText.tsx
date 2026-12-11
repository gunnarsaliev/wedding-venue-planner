import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import { LinkJSXConverter, RichText, type JSXConvertersFunction } from '@payloadcms/richtext-lexical/react'

import type { Locale } from '@/i18n/locales'
import { getPathname } from '@/i18n/navigation'

/** Renders Payload rich text with the site's editorial styles; internal links keep the current language. */
export function CmsRichText({ data, locale, className = '' }: { data: SerializedEditorState | null | undefined; locale: Locale; className?: string }) {
  if (!data) return null
  const converters: JSXConvertersFunction = ({ defaultConverters }) => ({
    ...defaultConverters,
    ...LinkJSXConverter({
      internalDocToHref: ({ linkNode }) => {
        const doc = linkNode.fields.doc
        const value = doc?.value
        const slug = typeof value === 'object' && value && 'slug' in value ? String(value.slug) : ''
        if (!slug) return '#'
        const href = doc?.relationTo === 'posts' ? `/blog/${slug}` : doc?.relationTo === 'categories' ? `/blog/category/${slug}` : `/${slug}`
        return getPathname({ href, locale })
      },
    }),
  })
  return <RichText data={data} converters={converters} className={`cms-prose ${className}`} />
}
