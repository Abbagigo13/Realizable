import { impactPct } from '@/lib/impact'

export interface QuotePoint {
  sizeUsd: number
  /** Price impact reported by Jupiter, in percent. */
  impactPct: number
  outputUsdc: number
  router: string | null
}

/** Four sizes spread from small to larger than the pools can take, so the check covers the whole curve. */
export function quoteSizes(depthUsd: number): number[] {
  const low = Math.max(10, depthUsd * 0.001)
  const high = Math.max(low * 10, depthUsd * 2)
  return Array.from({ length: 4 }, (_, i) => {
    const raw = low * (high / low) ** (i / 3)
    // Round to two significant figures so cached quotes get reused.
    const magnitude = 10 ** Math.floor(Math.log10(raw))
    return Math.round(raw / magnitude) * magnitude
  })
}

export interface Comparison {
  sizeUsd: number
  quoted: number
  estimated: number
  /** Quoted minus estimated, in percentage points. Positive means the real route was worse than our estimate. */
  diff: number
}

export function compareQuotes(points: QuotePoint[], depthUsd: number): Comparison[] {
  return [...points]
    .sort((a, b) => a.sizeUsd - b.sizeUsd)
    .map((point) => {
      const estimated = impactPct(point.sizeUsd, depthUsd)
      return { sizeUsd: point.sizeUsd, quoted: point.impactPct, estimated, diff: point.impactPct - estimated }
    })
}

/** The size where our estimate and the quote disagree most, in percentage points. */
export function largestGap(rows: Comparison[]): Comparison | null {
  return rows.reduce<Comparison | null>((worst, row) => (worst === null || Math.abs(row.diff) > Math.abs(worst.diff) ? row : worst), null)
}
