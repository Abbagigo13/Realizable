import { impactPct, realizableUsd, safeSizeUsd } from '@/lib/impact'
import type { Holding, Portfolio, RiskFlag } from '@/lib/types'

export interface Tick {
  mint: string
  priceUsd: number | null
  depthUsd: number | null
  at: number
}

export type AlertLevel = 10 | 25 | 50

export interface LiquidityAlert {
  id: string
  mint: string
  symbol: string
  level: AlertLevel
  dropPct: number
  fromUsd: number
  toUsd: number
  at: number
}

const NATIVE_SOL = '11111111111111111111111111111111'
const WRAPPED_SOL = 'So11111111111111111111111111111111111111112'
const LOW_LIQUIDITY_IMPACT_PCT = 10
const LEVELS: AlertLevel[] = [10, 25, 50]
const REARM_BELOW_PCT = 5

/** The address the live stream uses for a holding. Native SOL streams as wrapped SOL. */
export const streamMint = (mint: string) => (mint === NATIVE_SOL ? WRAPPED_SOL : mint)

/** The largest holdings that have a pool, which are the ones worth watching. */
export function watchList(holdings: Holding[], max: number): Holding[] {
  return holdings.filter((h) => h.depthUsd !== null).slice(0, max)
}

/** Re-price a portfolio with the latest live prices and liquidity. Holdings without a tick stay as loaded. */
export function applyTicks(portfolio: Portfolio, ticks: Record<string, Tick>): Portfolio {
  const holdings = portfolio.holdings.map((holding): Holding => {
    const tick = ticks[streamMint(holding.mint)]
    if (!tick || holding.depthUsd === null) return holding
    const price = tick.priceUsd
    const depth = tick.depthUsd ?? holding.depthUsd
    const paper = price !== null ? holding.balance * price : holding.paperValueUsd
    const flags: RiskFlag[] = holding.flags.filter((flag) => flag !== 'low_liquidity')
    if (impactPct(paper, depth) >= LOW_LIQUIDITY_IMPACT_PCT) flags.unshift('low_liquidity')
    return {
      ...holding,
      depthUsd: depth,
      paperValueUsd: paper,
      realizableValueUsd: realizableUsd(paper, depth),
      safeSizeUsd: Math.min(paper, safeSizeUsd(depth, portfolio.limitPct)),
      flags,
    }
  })

  const priced = holdings.filter((h) => h.realizableValueUsd !== null)
  const unpriced = holdings.filter((h) => h.realizableValueUsd === null)
  const paperValueUsd = priced.reduce((sum, h) => sum + h.paperValueUsd, 0)
  const realizableValueUsd = priced.reduce((sum, h) => sum + (h.realizableValueUsd ?? 0), 0)
  return {
    ...portfolio,
    holdings,
    paperValueUsd,
    realizableValueUsd,
    gapUsd: paperValueUsd - realizableValueUsd,
    noPoolValueUsd: unpriced.reduce((sum, h) => sum + h.paperValueUsd, 0),
  }
}

export interface AlertMemory {
  peak: number
  alerted: number
}

/**
 * Compare a new liquidity reading with the session peak. Returns an alert when liquidity first falls
 * past a level (10, 25 or 50 percent below the peak), and re-arms once it recovers to within 5 percent.
 */
export function checkLiquidity(
  memory: AlertMemory | undefined,
  tick: Tick,
  symbol: string,
): { memory: AlertMemory; alert: LiquidityAlert | null } | null {
  if (tick.depthUsd === null || tick.depthUsd <= 0) return null
  const peak = Math.max(memory?.peak ?? 0, tick.depthUsd)
  const dropPct = ((peak - tick.depthUsd) / peak) * 100
  let alerted = memory?.alerted ?? 0
  if (dropPct < REARM_BELOW_PCT) alerted = 0

  const level = [...LEVELS].reverse().find((l) => dropPct >= l)
  if (level && level > alerted) {
    return {
      memory: { peak, alerted: level },
      alert: { id: `${tick.mint}-${tick.at}-${level}`, mint: tick.mint, symbol, level, dropPct, fromUsd: peak, toUsd: tick.depthUsd, at: tick.at },
    }
  }
  return { memory: { peak, alerted }, alert: null }
}
