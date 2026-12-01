import { Link } from 'react-router-dom'

export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="2.5" y="2.5" width="19" height="19" rx="3" stroke="#F4F2F8" strokeOpacity="0.55" strokeWidth="1.5" />
      <rect x="2.5" y="9" width="19" height="12.5" rx="3" fill="#8B3DFF" />
      <rect x="2.5" y="8" width="19" height="2" fill="#FF6A2B" />
    </svg>
  )
}

export function Wordmark({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="inline-flex min-h-[44px] items-center gap-2.5" aria-label="Realizable home">
      <Mark />
      <span className="display text-[24px] leading-none text-ink">Realizable</span>
    </Link>
  )
}
