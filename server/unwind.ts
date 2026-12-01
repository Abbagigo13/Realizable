import { impactPct, realizableUsd, safeSizeUsd } from './analysis'
import { getTokenDepth } from './token'

// Each sale is capped by the price impact limit and by a share of recent hourly volume,
// so the plan never makes up most of the trading in the pool.
const PARTICIPATION = 0.1
const INTERVAL_MINUTES = 60
const MAX_CHUNKS = 48

export interface UnwindChunk {
  sizeUsd: number
  expectedUsdc: number
  impactPct: number
  afterMinutes: number
}

export interface UnwindPlan {
  mint: string
  sizeUsd: number
  maxImpactPct: number
  chunks: UnwindChunk[]
  totalExpectedUsdc: number
  remainingUsd: number
  truncated: boolean
  /** Assumes pool depth recovers between sales. Always an estimate. */
  estimated: true
}

export class PlanError extends Error {}

export async function planUnwind(mint: string, sizeUsd: number, maxImpactPct: number): Promise<UnwindPlan> {
  const depth = await getTokenDepth(mint)
  if (depth.totalLiquidityUsd <= 0) throw new PlanError('This token has no tradable pool, so there is nothing to plan against.')

  const volumeCap = depth.volume1hUsd * PARTICIPATION
  const impactCap = safeSizeUsd(depth.totalLiquidityUsd, maxImpactPct)
  const chunkUsd = volumeCap > 0 ? Math.min(impactCap, volumeCap) : impactCap

  const chunks: UnwindChunk[] = []
  let remaining = sizeUsd
  while (remaining > 0.005 && chunks.length < MAX_CHUNKS) {
    const size = Math.min(chunkUsd, remaining)
    chunks.push({
      sizeUsd: size,
      expectedUsdc: realizableUsd(size, depth.totalLiquidityUsd),
      impactPct: impactPct(size, depth.totalLiquidityUsd),
      afterMinutes: chunks.length * INTERVAL_MINUTES,
    })
    remaining -= size
  }

  return {
    mint,
    sizeUsd,
    maxImpactPct,
    chunks,
    totalExpectedUsdc: chunks.reduce((sum, c) => sum + c.expectedUsdc, 0),
    remainingUsd: Math.max(0, remaining),
    truncated: remaining > 0.005,
    estimated: true,
  }
}
