// Pure estimation math. No network calls here.
// Price impact, realizable value and safe size live in shared/impact.ts so the browser uses the same formulas.
export { impactPct, realizableUsd, safeSizeUsd } from '../shared/impact'

export const DEFAULT_LIMIT_PCT = 2
export const LOW_LIQUIDITY_IMPACT_PCT = 10
const WASH_TX_PER_TRADER = 30
const WASH_TURNOVER = 3
const CONCENTRATION_PCT = 50

export interface PoolStats {
  reserveUsd: number
  volume24hUsd: number
  volume1hUsd: number
  transactions24h: number
  uniqueTraders24h: number
}

/** Heavy repeat trading by few wallets, on a pool that turns over many times its size. */
export function washSuspected(pool: PoolStats): boolean {
  if (pool.reserveUsd <= 0 || pool.uniqueTraders24h <= 0) return false
  const perTrader = pool.transactions24h / pool.uniqueTraders24h
  const turnover = pool.volume24hUsd / pool.reserveUsd
  return perTrader >= WASH_TX_PER_TRADER && turnover >= WASH_TURNOVER
}

export interface HolderRow {
  percentage: number
  label: string | null
}

/** Share held by the ten largest holders, leaving out liquidity pool accounts. */
export function topHolderShare(holders: HolderRow[]): number {
  return holders
    .filter((holder) => holder.label?.toUpperCase() !== 'LP')
    .slice(0, 10)
    .reduce((sum, holder) => sum + holder.percentage, 0)
}

export const isConcentrated = (sharePct: number) => sharePct >= CONCENTRATION_PCT
