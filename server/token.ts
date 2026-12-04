import { cg, num } from './coingecko'
import { getStockCoinIds } from './stocks'
import {
  DEFAULT_LIMIT_PCT,
  impactPct,
  isConcentrated,
  realizableUsd,
  safeSizeUsd,
  topHolderShare,
  washSuspected,
  type HolderRow,
  type PoolStats,
} from './analysis'

interface PoolResource {
  attributes: {
    address: string
    name: string
    base_token_price_usd: string | null
    quote_token_price_usd: string | null
    reserve_in_usd: string | null
    volume_usd?: Record<string, string | null>
    transactions?: Record<string, { buys: number; sells: number; unique_traders?: number } | undefined>
  }
  relationships: {
    base_token: { data: { id: string } }
    dex: { data: { id: string } }
  }
}

interface HolderResponse {
  data?: { attributes?: { holders?: Array<{ percentage: string; label: string | null }> } }
}

export interface PoolSummary {
  address: string
  name: string
  dex: string
  liquidityUsd: number
  volume24hUsd: number
  uniqueTraders24h: number
  washVolumeSuspected: boolean
}

interface InfoResponse {
  data?: { attributes?: { name?: string; symbol?: string; decimals?: number; image_url?: string | null; coingecko_coin_id?: string | null } }
}

interface TokenDataResponse {
  data?: { attributes?: { total_reserve_in_usd?: string | null } }
}

export interface TokenDepth {
  mint: string
  name: string | null
  symbol: string | null
  decimals: number | null
  /** Coingecko's id for this token, when it has one. */
  coinId: string | null
  tokenizedStock: boolean
  imageUrl: string | null
  pools: PoolSummary[]
  /** Value of this token sitting in all of its pools, one side only. What a sale pushes against. */
  totalLiquidityUsd: number
  /** Combined size of the listed pools, both sides. */
  poolsTvlUsd: number
  volume1hUsd: number
  priceUsd: number | null
  topHolderSharePct: number | null
  washVolumeSuspected: boolean
  concentratedHolders: boolean
}

const POOLS_TTL = 5 * 60_000
const HOLDERS_TTL = 10 * 60_000
const INFO_TTL = 60 * 60_000

/** Just the token logo, for rows where the full pool and holder check does not run. */
export async function getTokenImage(mintInput: string): Promise<string | null> {
  const mint = mintInput === '11111111111111111111111111111111' ? 'So11111111111111111111111111111111111111112' : mintInput
  const response = await cg<InfoResponse>(`/onchain/networks/solana/tokens/${mint}/info`, INFO_TTL).catch(() => null)
  const url = response?.data?.attributes?.image_url
  return url && !url.includes('missing') ? url : null
}

export async function getTokenDepth(mint: string): Promise<TokenDepth> {
  const [poolsResponse, holdersResponse, infoResponse, dataResponse] = await Promise.all([
    cg<{ data?: PoolResource[] }>(`/onchain/networks/solana/tokens/${mint}/pools?include=dex`, POOLS_TTL),
    cg<HolderResponse>(`/onchain/networks/solana/tokens/${mint}/top_holders?holders=20`, HOLDERS_TTL).catch(() => null),
    cg<InfoResponse>(`/onchain/networks/solana/tokens/${mint}/info`, INFO_TTL).catch(() => null),
    cg<TokenDataResponse>(`/onchain/networks/solana/tokens/${mint}`, POOLS_TTL).catch(() => null),
  ])
  const info = infoResponse?.data?.attributes
  const stockIds = await getStockCoinIds().catch(() => new Set<string>())
  const image = info?.image_url && !info.image_url.includes('missing') ? info.image_url : null

  const stats: Array<{ summary: PoolSummary; stats: PoolStats }> = []
  let priceUsd: number | null = null
  let priceReserve = -1

  for (const pool of poolsResponse.data ?? []) {
    const a = pool.attributes
    const reserve = num(a.reserve_in_usd) ?? 0
    const tx24 = a.transactions?.h24
    const poolStats: PoolStats = {
      reserveUsd: reserve,
      volume24hUsd: num(a.volume_usd?.h24) ?? 0,
      volume1hUsd: num(a.volume_usd?.h1) ?? 0,
      transactions24h: (tx24?.buys ?? 0) + (tx24?.sells ?? 0),
      uniqueTraders24h: tx24?.unique_traders ?? 0,
    }
    stats.push({
      stats: poolStats,
      summary: {
        address: a.address,
        name: a.name,
        dex: pool.relationships.dex.data.id,
        liquidityUsd: reserve,
        volume24hUsd: poolStats.volume24hUsd,
        uniqueTraders24h: poolStats.uniqueTraders24h,
        washVolumeSuspected: washSuspected(poolStats),
      },
    })
    // Take the price from the deepest pool, using the side that is this token.
    if (reserve > priceReserve) {
      const isBase = pool.relationships.base_token.data.id === `solana_${mint}`
      priceUsd = num(isBase ? a.base_token_price_usd : a.quote_token_price_usd)
      priceReserve = reserve
    }
  }

  stats.sort((x, y) => y.stats.reserveUsd - x.stats.reserveUsd)
  const deepest = stats[0]
  const holders: HolderRow[] =
    holdersResponse?.data?.attributes?.holders?.map((h) => ({ percentage: num(h.percentage) ?? 0, label: h.label })) ?? []
  const share = holders.length > 0 ? topHolderShare(holders) : null
  const poolsTvl = stats.reduce((sum, s) => sum + s.stats.reserveUsd, 0)
  const tokenSide = num(dataResponse?.data?.attributes?.total_reserve_in_usd)

  return {
    mint,
    name: info?.name ?? null,
    symbol: info?.symbol ?? null,
    decimals: typeof info?.decimals === 'number' ? info.decimals : null,
    coinId: info?.coingecko_coin_id ?? null,
    tokenizedStock: info?.coingecko_coin_id ? stockIds.has(info.coingecko_coin_id) : false,
    imageUrl: image,
    pools: stats.map((s) => s.summary),
    totalLiquidityUsd: tokenSide ?? poolsTvl / 2,
    poolsTvlUsd: poolsTvl,
    volume1hUsd: stats.reduce((sum, s) => sum + s.stats.volume1hUsd, 0),
    priceUsd,
    topHolderSharePct: share,
    washVolumeSuspected: deepest ? deepest.summary.washVolumeSuspected : false,
    concentratedHolders: share !== null && isConcentrated(share),
  }
}

export async function getTokenReport(mint: string, sizeUsd: number | null, limitPct = DEFAULT_LIMIT_PCT) {
  const depth = await getTokenDepth(mint)
  const hasPool = depth.totalLiquidityUsd > 0
  return {
    ...depth,
    limitPct,
    sizeUsd,
    impactAtSizePct: hasPool && sizeUsd !== null ? impactPct(sizeUsd, depth.totalLiquidityUsd) : null,
    realizableAtSizeUsd: hasPool && sizeUsd !== null ? realizableUsd(sizeUsd, depth.totalLiquidityUsd) : null,
    safeSizeUsd: hasPool ? safeSizeUsd(depth.totalLiquidityUsd, limitPct) : null,
    estimated: true as const,
    updatedAt: new Date().toISOString(),
  }
}
