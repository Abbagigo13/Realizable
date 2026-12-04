import { impactPct } from '@/lib/impact'
import { formatCompact } from '@/lib/format'
import { useElementWidth } from '@/hooks/useElementWidth'
import type { QuotePoint } from '@/lib/quotes'

interface Props {
  liquidityUsd: number
  minUsd: number
  maxUsd: number
  sizeUsd: number
  limitPct: number
  safeUsd: number
  /** Real route quotes to draw over the estimate. */
  quotes?: QuotePoint[]
  className?: string
}

const M = { top: 16, right: 14, bottom: 34, left: 42 }
const Y_MAX = 60
const POINTS = 90

export function ImpactCurve({ liquidityUsd, minUsd, maxUsd, sizeUsd, limitPct, safeUsd, quotes, className }: Props) {
  const { ref, width: W } = useElementWidth<HTMLDivElement>()
  const H = W < 480 ? 220 : 280
  const logMin = Math.log10(minUsd)
  const logMax = Math.log10(maxUsd)
  const x = (usd: number) => M.left + ((Math.log10(Math.max(usd, minUsd)) - logMin) / (logMax - logMin)) * (W - M.left - M.right)
  const y = (pct: number) => M.top + (1 - Math.min(pct, Y_MAX) / Y_MAX) * (H - M.top - M.bottom)

  const samples = Array.from({ length: POINTS }, (_, i) => {
    const usd = 10 ** (logMin + ((logMax - logMin) * i) / (POINTS - 1))
    return { usd, pct: impactPct(usd, liquidityUsd) }
  })
  const safeIndex = samples.findIndex((s) => s.usd >= safeUsd)
  const cut = safeIndex === -1 ? samples.length : Math.max(safeIndex, 1)
  const path = (rows: typeof samples) => rows.map((s, i) => `${i === 0 ? 'M' : 'L'}${x(s.usd).toFixed(1)} ${y(s.pct).toFixed(1)}`).join(' ')

  const decades: number[] = []
  const perDecade = (W - M.left - M.right) / (logMax - logMin)
  const every = Math.max(1, Math.ceil(48 / perDecade))
  for (let p = Math.ceil(logMin); p <= Math.floor(logMax); p += every) decades.push(10 ** p)

  const markerX = x(Math.min(Math.max(sizeUsd, minUsd), maxUsd))
  const markerY = y(impactPct(sizeUsd, liquidityUsd))

  return (
    <div ref={ref} className="w-full">
    <svg
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      className={className}
      role="img"
      aria-label={`Price impact by sale size. A sale of ${formatCompact(sizeUsd)} dollars has an estimated impact of ${impactPct(sizeUsd, liquidityUsd).toFixed(1)} percent. Staying under ${limitPct} percent means selling at most ${formatCompact(safeUsd)} dollars.${quotes && quotes.length > 0 ? ` ${quotes.length} real route quotes are drawn as diamonds.` : ''}`}
    >
      {[0, 10, 20, 30, 40, 50, 60].map((pct) => (
        <g key={pct}>
          <line x1={M.left} x2={W - M.right} y1={y(pct)} y2={y(pct)} stroke="rgba(255,255,255,0.06)" />
          <text x={M.left - 8} y={y(pct) + 3.5} textAnchor="end" className="mono" fontSize="11" fill="#8B87A0">
            {pct}%
          </text>
        </g>
      ))}
      {decades.map((usd) => (
        <g key={usd}>
          <line x1={x(usd)} x2={x(usd)} y1={H - M.bottom} y2={H - M.bottom + 5} stroke="rgba(255,255,255,0.25)" />
          <text x={x(usd)} y={H - M.bottom + 20} textAnchor="middle" className="mono" fontSize="11" fill="#8B87A0">
            ${formatCompact(usd)}
          </text>
        </g>
      ))}
      <line x1={M.left} x2={W - M.right} y1={H - M.bottom} y2={H - M.bottom} stroke="rgba(255,255,255,0.18)" />

      {/* Impact limit */}
      <line x1={M.left} x2={W - M.right} y1={y(limitPct)} y2={y(limitPct)} stroke="#B58CFF" strokeDasharray="4 5" strokeOpacity="0.7" />
      <text x={W - M.right} y={y(limitPct) - 6} textAnchor="end" className="mono" fontSize="11" fill="#B58CFF">
        {limitPct}% limit
      </text>

      {/* Curve: violet up to the safe size, ember beyond it. */}
      <path d={path(samples.slice(0, cut + 1))} fill="none" stroke="#8B3DFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {cut < samples.length && (
        <path d={path(samples.slice(cut))} fill="none" stroke="#FF6A2B" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      )}

      {/* Current size */}
      <line x1={markerX} x2={markerX} y1={M.top} y2={H - M.bottom} stroke="rgba(244,242,248,0.35)" strokeDasharray="2 4" />
      <circle cx={markerX} cy={markerY} r="5.5" fill="#0A0A0F" stroke="#F4F2F8" strokeWidth="2" />
      {quotes?.map((quote) => (
        <g key={quote.sizeUsd}>
          <line x1={x(quote.sizeUsd)} x2={x(quote.sizeUsd)} y1={y(impactPct(quote.sizeUsd, liquidityUsd))} y2={y(quote.impactPct)} stroke="#F4F2F8" strokeOpacity="0.35" strokeDasharray="2 3" />
          <rect
            x={x(quote.sizeUsd) - 4.5}
            y={y(quote.impactPct) - 4.5}
            width="9"
            height="9"
            transform={`rotate(45 ${x(quote.sizeUsd)} ${y(quote.impactPct)})`}
            fill="#0A0A0F"
            stroke="#F4F2F8"
            strokeWidth="1.8"
          >
            <title>{`Jupiter quote: selling ${formatCompact(quote.sizeUsd)} dollars has ${quote.impactPct.toFixed(1)} percent impact`}</title>
          </rect>
        </g>
      ))}
    </svg>
    </div>
  )
}
