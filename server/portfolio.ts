import { cg, num } from './coingecko'
import { DEFAULT_LIMIT_PCT, LOW_LIQUIDITY_IMPACT_PCT, impactPct, realizableUsd, safeSizeUsd } from './analysis'
import { getSparkline } from './history'
import { getStockCoinIds } from './stocks'
import { getTokenDepth, getTokenImage } from './token'

interface BalanceRow {
  address: string
  token_type: 'native' | 'spl'
  name: string
  symbol: string
  balance: string | null
  balance_raw: string
  decimals: number
  value_usd: string | null
  total_reserve_in_usd: string | null
  coingecko_coin_id?: string | null
  h24_price_change_percentage?: string | null
}

interface BalancesResponse {
  data?: { attributes?: { total_holdings?: number; balances?: BalanceRow[] } }
}

type RiskFlag = 'low_liquidity' | 'concentrated_holders' | 'wash_volume'

export interface HoldingReport {
  mint: string
  symbol: string
  name: string
  logoUrl: string | null
  balance: number
  paperValueUsd: number
  realizableValueUsd: number | null
  safeSizeUsd: number | null
  /** Value of the token sitting in all of its pools, one side only. Null when there is no pool. */
  depthUsd: number | null
  /** Price change over 24 hours, in percent. */
  change24hPct: number | null
  /** Closing prices over about 7 days, oldest first. Only for the 10 largest holdings. */
  history: number[] | null
  tokenizedStock: boolean
  flags: RiskFlag[]
  /** True when holder and trading checks ran for this token. */
  checked: boolean
  estimated: true
}

export interface PortfolioReport {
  address: string
  paperValueUsd: number
  realizableValueUsd: number
  gapUsd: number
  noPoolValueUsd: number
  noPoolCount: number
  holdingsCount: number
  shownCount: number
  limitPct: number
  holdings: HoldingReport[]
  updatedAt: string
}

const PAGE_SIZE = 100
const MIN_VALUE_USD = 1
const DEEP_CHECK_COUNT = 10
const BALANCES_TTL = 60_000

function balanceOf(row: BalanceRow): number {
  const direct = num(row.balance)
  if (direct !== null) return direct
  const raw = num(row.balance_raw)
  return raw === null ? 0 : raw / 10 ** row.decimals
}

export async function getPortfolio(address: string): Promise<PortfolioReport> {
  const query = `networks=solana&sort=value_usd_desc&per_page=${PAGE_SIZE}&value_usd_min=${MIN_VALUE_USD}`
  const response = await cg<BalancesResponse>(`/onchain/wallets/${address}/balances?${query}`, BALANCES_TTL)
  const rows = response.data?.attributes?.balances ?? []
  const holdingsCount = response.data?.attributes?.total_holdings ?? rows.length

  const stockIds = await getStockCoinIds().catch(() => new Set<string>())
  const coinIds = new Map<string, string | null | undefined>()
  const holdings: HoldingReport[] = []
  for (const row of rows) {
    coinIds.set(row.address, row.coingecko_coin_id)
    const paper = num(row.value_usd)
    if (paper === null || paper <= 0) continue
    const reserve = num(row.total_reserve_in_usd)
    const hasPool = reserve !== null && reserve > 0
    const flags: RiskFlag[] = []
    if (hasPool && impactPct(paper, reserve) >= LOW_LIQUIDITY_IMPACT_PCT) flags.push('low_liquidity')
    holdings.push({
      mint: row.address,
      symbol: row.symbol,
      name: row.name,
      logoUrl: null,
      balance: balanceOf(row),
      paperValueUsd: paper,
      realizableValueUsd: hasPool ? realizableUsd(paper, reserve) : null,
      safeSizeUsd: hasPool ? Math.min(paper, safeSizeUsd(reserve, DEFAULT_LIMIT_PCT)) : null,
      depthUsd: hasPool ? reserve : null,
      change24hPct: num(row.h24_price_change_percentage),
      history: null,
      tokenizedStock: row.coingecko_coin_id ? stockIds.has(row.coingecko_coin_id) : false,
      flags,
      checked: false,
      estimated: true,
    })
  }

  // Holder and trading checks cost two calls per token, so they run for the largest holdings only.
  // The native coin has no token pool endpoint, so it is skipped.
  const toCheck = holdings.filter((h) => h.realizableValueUsd !== null && h.mint !== '11111111111111111111111111111111').slice(0, DEEP_CHECK_COUNT)
  await Promise.all(
    toCheck.map(async (holding) => {
      try {
        const depth = await getTokenDepth(holding.mint)
        if (depth.concentratedHolders) holding.flags.push('concentrated_holders')
        if (depth.washVolumeSuspected) holding.flags.push('wash_volume')
        holding.logoUrl = depth.imageUrl
        holding.checked = true
      } catch {
        // Leave the holding unchecked. The row still shows its value-based estimate.
      }
    }),
  )

  // Seven day charts for the ten largest priced holdings, including the native coin.
  await Promise.all(
    holdings
      .filter((h) => h.realizableValueUsd !== null)
      .slice(0, DEEP_CHECK_COUNT)
      .map(async (holding) => {
        holding.history = await getSparkline(holding.mint, coinIds.get(holding.mint))
        if (!holding.logoUrl) holding.logoUrl = await getTokenImage(holding.mint)
      }),
  )

  const priced = holdings.filter((h) => h.realizableValueUsd !== null)
  const unpriced = holdings.filter((h) => h.realizableValueUsd === null)
  const paperValueUsd = priced.reduce((sum, h) => sum + h.paperValueUsd, 0)
  const realizableValueUsd = priced.reduce((sum, h) => sum + (h.realizableValueUsd ?? 0), 0)

  return {
    address,
    paperValueUsd,
    realizableValueUsd,
    gapUsd: paperValueUsd - realizableValueUsd,
    noPoolValueUsd: unpriced.reduce((sum, h) => sum + h.paperValueUsd, 0),
    noPoolCount: unpriced.length,
    holdingsCount,
    shownCount: holdings.length,
    limitPct: DEFAULT_LIMIT_PCT,
    holdings,
    updatedAt: new Date().toISOString(),
  }
}
