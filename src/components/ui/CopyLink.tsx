'use client'

import { useState, useSyncExternalStore } from 'react'

const noopSubscribe = () => () => {}

export function CopyLink({ path, label = 'Copy link' }: { path: string; label?: string }) {
  const origin = useSyncExternalStore(noopSubscribe, () => window.location.origin, () => '')
  const url = `${origin}${path}`
  const [copied, setCopied] = useState(false)

  return (
    <div className="flex items-stretch border border-linen bg-white text-sm">
      <input
        readOnly
        value={url}
        aria-label="Shareable link"
        onFocus={(e) => e.currentTarget.select()}
        className="min-w-0 flex-1 bg-transparent px-3 py-2 text-charcoal/70 focus:outline-none"
      />
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(url)
          setCopied(true)
          setTimeout(() => setCopied(false), 1800)
        }}
        className="shrink-0 border-l border-linen px-4 text-[11px] tracking-[0.15em] text-sage uppercase transition hover:bg-ivory hover:text-gold"
      >
        <span aria-live="polite">{copied ? 'Copied ✓' : label}</span>
      </button>
    </div>
  )
}
