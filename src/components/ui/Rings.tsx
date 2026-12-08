export function Rings({ className = '', size = 56 }: { className?: string; size?: number }) {
  return (
    <svg viewBox="0 0 64 40" width={size} height={(size * 40) / 64} className={className} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.6">
        <circle cx="25" cy="22" r="12" />
        <circle cx="39" cy="22" r="12" />
      </g>
    </svg>
  )
}
