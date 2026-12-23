import type { MetadataRoute } from 'next'

import { SITE_NAME } from '@/lib/seo'

/** Makes the site installable. The icons are rendered from src/app/icon.svg. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: 'Plan every detail of your wedding in one elegant workspace.',
    // Unprefixed: next-intl sends returning Bulgarian users on to /bg/dashboard
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    background_color: '#faf8f5',
    theme_color: '#faf8f5',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
