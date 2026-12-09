import { slugField as payloadSlugField, type CollectionSlug, type RowField } from 'payload'

import { slugify } from '../lib/slugify'

type Slugify = NonNullable<NonNullable<Parameters<typeof payloadSlugField>[0]>['slugify']>

/**
 * Payload's slug field: the slug is locked in the admin by default, with a
 * "Generate" button (from `from`, default `title`) and an unlock toggle for
 * typing it by hand. Until the first publish it follows the title on autosave;
 * after that it only changes when someone regenerates or edits it on purpose,
 * so live URLs don't break.
 *
 * Our slugify transliterates Cyrillic (София → sofia) and appends a short
 * random suffix if the slug is already taken. With `localized: true` each
 * language has its own slug, unique within that language.
 */
export const slugField = (
  collection: CollectionSlug,
  { from = 'title', localized = false }: { from?: string; localized?: boolean } = {},
): RowField => {
  const uniqueSlug: Slugify = async ({ data, req, valueToSlugify }) => {
    if (!valueToSlugify) return undefined
    const base = slugify(String(valueToSlugify)) || collection
    const id = data?.id
    let candidate = base
    for (let attempt = 0; attempt < 8; attempt++) {
      const { totalDocs } = await req.payload.count({
        collection,
        where: { slug: { equals: candidate }, ...(id ? { id: { not_equals: id } } : {}) },
        ...(localized && req.locale && req.locale !== 'all' ? { locale: req.locale } : {}),
        overrideAccess: true,
        req,
      })
      if (totalDocs === 0) break
      candidate = `${base}-${Math.random().toString(36).slice(2, 6)}`
    }
    return candidate
  }

  return payloadSlugField({
    useAsSlug: from,
    localized,
    slugify: uniqueSlug,
    overrides: (row) => {
      const slug = row.fields.find((f) => 'name' in f && f.name === 'slug')
      if (slug && slug.type === 'text') {
        slug.label = { en: 'Slug', bg: 'URL адрес (slug)' }
        slug.admin = {
          ...slug.admin,
          description: {
            en: 'Used in the URL. Locked by default: use Generate to rebuild it from the title, or unlock to edit. Cyrillic is transliterated (София → sofia).',
            bg: 'Използва се в URL адреса. Заключено е по подразбиране: „Генерирай“ го създава от заглавието, а отключването позволява ръчна редакция. Кирилицата се транслитерира (София → sofia).',
          },
        }
      }
      return row
    },
  })
}
