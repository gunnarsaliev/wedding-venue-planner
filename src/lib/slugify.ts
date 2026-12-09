/**
 * Cyrillic → Latin, using Bulgaria's official Streamlined System (2009 law):
 * ж→zh, ц→ts, ч→ch, ш→sh, щ→sht, ъ→a, ь→y, ю→yu, я→ya, й→y, х→h.
 * A few Russian/Ukrainian letters are mapped too, so any Cyrillic title yields a slug.
 */
const CYRILLIC: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y',
  к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u',
  ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sht', ъ: 'a', ь: 'y', ю: 'yu', я: 'ya',
  ё: 'yo', ы: 'y', э: 'e', є: 'ye', і: 'i', ї: 'yi', ґ: 'g', ѝ: 'i',
}

export function transliterate(input: string): string {
  return (
    input
      .toLowerCase()
      // Bulgarian rule: "ия" at the end of a word is "ia" (София → sofia, Мария → maria)
      .replace(/ия(?=[^\p{L}]|$)/gu, 'ia')
      // Statutory exception: the country's name is "Bulgaria" (also български → bulgarski)
      .replace(/българ/g, 'bulgar')
      .replace(/[Ѐ-ӿ]/g, (ch) => CYRILLIC[ch] ?? '')
  )
}

/** URL-safe slug in any language: transliterates Cyrillic and strips Latin accents. */
export function slugify(input: string): string {
  return transliterate(input)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}
