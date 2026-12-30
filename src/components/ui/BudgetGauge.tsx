/** Half-circle gauge: how much of the budget is committed, with the headline figure inside. */
export function BudgetGauge({ fraction, value, caption, label }: { fraction: number; value: string; caption: string; label: string }) {
  const pct = Math.max(0, Math.min(1, fraction))
  const angle = Math.PI * (1 - pct)
  const arc = 'M 20 120 A 100 100 0 0 1 220 120'
  return (
    <div className="relative mx-auto w-full max-w-sm">
      <svg viewBox="0 0 240 132" className="w-full" role="img" aria-label={label}>
        <defs>
          <linearGradient id="budget-gauge" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#cdea5a" />
            <stop offset="0.4" stopColor="#f4e867" />
            <stop offset="0.65" stopColor="#f2bf6b" />
            <stop offset="1" stopColor="#d63fae" />
          </linearGradient>
        </defs>
        <path d={arc} fill="none" stroke="#e8e6e3" strokeWidth="16" strokeLinecap="round" />
        {pct > 0 && <path d={arc} fill="none" stroke="url(#budget-gauge)" strokeWidth="16" strokeLinecap="round" pathLength={100} strokeDasharray={`${pct * 100} 100`} />}
        <circle cx={120 + 100 * Math.cos(angle)} cy={120 - 100 * Math.sin(angle)} r="9" fill="#d63fae" stroke="#fff" strokeWidth="3" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <p className="text-4xl font-semibold tracking-tight tabular-nums">{value}</p>
        <p className="text-sm text-charcoal/65">{caption}</p>
      </div>
    </div>
  )
}
