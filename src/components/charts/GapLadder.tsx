import { motion, useReducedMotion } from 'framer-motion'

export interface LadderRow {
  label: string
  /** Paper value as a 0 to 1 share of the chart height. */
  paper: number
  /** Realizable value as a 0 to 1 share of the chart height. */
  realizable: number
}

const W = 560
const H = 260
const PAD_X = 12
const BASE = H - 24

// Shape only. These rows are a drawn illustration and carry no values.
export const ILLUSTRATION_ROWS: LadderRow[] = [
  { label: 'A', paper: 0.92, realizable: 0.8 },
  { label: 'B', paper: 0.74, realizable: 0.5 },
  { label: 'C', paper: 0.6, realizable: 0.27 },
  { label: 'D', paper: 0.48, realizable: 0.34 },
  { label: 'E', paper: 0.38, realizable: 0.1 },
  { label: 'F', paper: 0.26, realizable: 0.16 },
]

export function GapLadder({ rows = ILLUSTRATION_ROWS, className }: { rows?: LadderRow[]; className?: string }) {
  const reduce = useReducedMotion()
  const slot = (W - PAD_X * 2) / rows.length
  const barW = Math.min(46, slot * 0.62)
  const maxH = BASE - 8

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} role="img" aria-label="Illustration: each token has an outlined bar for paper value and a filled bar for realizable value, with the gap marked in orange.">
      {[0.25, 0.5, 0.75, 1].map((t) => (
        <line key={t} x1={0} x2={W} y1={BASE - maxH * t} y2={BASE - maxH * t} stroke="rgba(255,255,255,0.06)" strokeDasharray="2 6" />
      ))}
      <line x1={0} x2={W} y1={BASE} y2={BASE} stroke="rgba(255,255,255,0.18)" />
      {rows.map((row, i) => {
        const x = PAD_X + slot * i + (slot - barW) / 2
        const paperH = maxH * row.paper
        const realH = maxH * row.realizable
        return (
          <g key={row.label}>
            <rect x={x} y={BASE - paperH} width={barW} height={paperH} rx={3} fill="rgba(255,255,255,0.025)" stroke="rgba(244,242,248,0.35)" strokeDasharray="3 3" />
            <motion.g
              style={{ transformOrigin: `${x + barW / 2}px ${BASE}px` }}
              initial={reduce ? false : { scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ duration: 0.7, delay: 0.1 + i * 0.07, ease: [0.22, 1, 0.36, 1] }}
            >
              <rect x={x} y={BASE - realH} width={barW} height={realH} rx={3} fill="#8B3DFF" />
              <rect x={x} y={BASE - paperH} width={barW} height={3} fill="#FF6A2B" />
              <rect x={x + barW / 2 - 0.75} y={BASE - paperH + 3} width={1.5} height={paperH - realH - 3} fill="#FF6A2B" fillOpacity={0.55} />
            </motion.g>
          </g>
        )
      })}
    </svg>
  )
}

export function LadderLegend() {
  return (
    <ul className="mono flex flex-wrap gap-x-6 gap-y-2 text-[11px] uppercase tracking-[0.08em] text-subtle">
      <li className="flex items-center gap-2">
        <span className="inline-block h-3 w-3 rounded-[3px] border border-dashed border-white/40" aria-hidden />
        Paper value
      </li>
      <li className="flex items-center gap-2">
        <span className="inline-block h-3 w-3 rounded-[3px] bg-violet" aria-hidden />
        Realizable value
      </li>
      <li className="flex items-center gap-2">
        <span className="inline-block h-[3px] w-3 bg-ember" aria-hidden />
        The gap
      </li>
    </ul>
  )
}
