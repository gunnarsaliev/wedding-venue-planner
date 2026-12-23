'use client'

import { useEffect } from 'react'

/** Registers public/sw.js (the offline page). Production only, so it never masks a stopped dev server. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch((error) => {
      console.error('[pwa] service worker registration failed', error)
    })
  }, [])
  return null
}
