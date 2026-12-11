import type { Media } from '@/payload-types'

/** Uploaded image (R2/CDN URL) with intrinsic size to avoid layout shift. */
export function MediaImage({ media, className = '', priority = false, sizes }: { media: Media; className?: string; priority?: boolean; sizes?: string }) {
  if (!media.url || !media.mimeType?.startsWith('image/')) return null
  return (
    // eslint-disable-next-line @next/next/no-img-element -- served from R2/CDN; sizes come from Payload
    <img
      src={media.url}
      alt={media.alt ?? ''}
      width={media.width ?? undefined}
      height={media.height ?? undefined}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      sizes={sizes}
      className={className}
    />
  )
}
