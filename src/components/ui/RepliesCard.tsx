import { useTranslations } from 'next-intl'

/** RSVP progress: how many are coming, on the brand gradient with a marker. */
export function RepliesCard({ yes, waiting, declined, total }: { yes: number; waiting: number; declined: number; total: number }) {
  const t = useTranslations('Replies')
  // The marker rides the curve, kept clear of the faded ends
  const x = Math.max(8, Math.min(92, total ? (yes / total) * 100 : 0))
  const y = 16 - 20 * (x / 100) * (1 - x / 100)
  return (
    <div className="rounded-3xl bg-mist px-5 py-5">
      <div className="flex items-start justify-between gap-3">
        <p>
          <span className="text-4xl font-semibold tracking-tight tabular-nums">{yes}</span>
          <span className="ml-2 text-sm text-charcoal/70">{t('ofComing', { total })}</span>
        </p>
        <p className="text-xs text-charcoal/65">{t('title')}</p>
      </div>
      {/* Edge to edge, fading out at both ends */}
      <div className="relative -mx-5 mt-3 h-6" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={yes} aria-label={t('title')}>
        <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="size-full [mask-image:linear-gradient(90deg,transparent,#000_10%,#000_90%,transparent)]" aria-hidden="true">
          <defs>
            <linearGradient id="replies-band" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="0">
              <stop offset="0.08" stopColor="#cdea5a" />
              <stop offset="0.32" stopColor="#f4e867" />
              <stop offset="0.52" stopColor="#f2bf6b" />
              <stop offset="0.72" stopColor="#e2679b" />
              <stop offset="0.92" stopColor="#d63fae" />
            </linearGradient>
          </defs>
          <path d="M 0 16 Q 50 6 100 16" fill="none" stroke="url(#replies-band)" strokeWidth="9" vectorEffect="non-scaling-stroke" />
        </svg>
        <span aria-hidden="true" className="absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-berry shadow" style={{ left: `${x}%`, top: `${y}px` }} />
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-charcoal/70">
        {(
          [
            ['bg-lime', t('yes', { count: yes })],
            ['bg-amber', t('waiting', { count: waiting })],
            ['bg-berry', t('declined', { count: declined })],
          ] as const
        ).map(([dot, label]) => (
          <li key={dot} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`size-2 rounded-full ${dot}`} />
            {label}
          </li>
        ))}
      </ul>
    </div>
  )
}
