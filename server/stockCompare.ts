import { cg, num } from './coingecko'
import { safeSizeUsd } from './analysis'
import { getStockCoinIds } from './stocks'

// For a tokenized stock, find the same company's tokens from other issuers and compare their Solana exit liquidity.
// Coingecko's RWA data covers the tokenized market only. It does not include the underlying stock's exchange price,
// so prices here are compared with Coingecko's aggregate tokenized price, not with the stock market.

const LIST_TTL = 6 * 60 * 60_000
const RWA_TTL = 10 * 60_000
const TOKEN_TTL = 5 * 60_000
const MAX_SOLANA_TOKENS = 8
const MAX_CANDIDATES = 4

interface RwaListItem {
  id: string
  symbol: string
  name: string
  asset_type: string
}

interface RwaDetail {
  id: string
  symbol: string
  name: string
  tokens?: Array<{
    id: string
    symbol: string
    name: string
    platforms?: Record<string, string | undefined>
    issuer_details?: { id: string; name: string } | null
  }>
  tokenized_market_data?: { current_price?: number | null; price_change_percentage_24h?: number | null }
}

interface TokenDataResponse {
  data?: { attributes?: { price_usd?: string | null; total_reserve_in_usd?: string | null; volume_usd?: { h24?: string | null } } }
}

interface InfoResponse {
  data?: { attributes?: { symbol?: string; coingecko_coin_id?: string | null } }
}

export interface StockIssuerRow {
  mint: string
  coinId: string
  symbol: string
  name: string
  issuer: string | null
  priceUsd: number | null
  /** Price against the aggregate tokenized price, in percent. */
  premiumPct: number | null
  /** Value of the token sitting in its Solana pools, one side. */
  depthUsd: number
  volume24hUsd: number
  safeSizeUsd: number
  current: boolean
}

export interface StockComparison {
  assetId: string
  assetName: string
  assetSymbol: string
  aggregatePriceUsd: number | null
  aggregateChange24hPct: number | null
  limitPct: number
  otherChains: number
  rows: StockIssuerRow[]
  updatedAt: string
}

const LIMIT_PCT = 2

async function findRwa(coinId: string, symbol: string): Promise<RwaDetail | null> {
  const list = await cg<RwaListItem[]>('/rwas/list', LIST_TTL)
  const lower = symbol.toLowerCase()
  // The RWA symbol is the start of its tokens' symbols, such as nvda for nvdax. Membership is checked below, so a wrong guess never sticks.
  const candidates = list
    .filter((item) => item.symbol.length >= 2 && lower.startsWith(item.symbol.toLowerCase()))
    .sort((a, b) => b.symbol.length - a.symbol.length)
    .slice(0, MAX_CANDIDATES)

  for (const candidate of candidates) {
    const detail = await cg<RwaDetail>(`/rwas/${encodeURIComponent(candidate.id)}?tokens=true&tokenized_market_data=true`, RWA_TTL).catch(() => null)
    if (detail?.tokens?.some((token) => token.id === coinId)) return detail
  }
  return null
}

export async function getStockComparison(mint: string): Promise<StockComparison | null> {
  const info = await cg<InfoResponse>(`/onchain/networks/solana/tokens/${mint}/info`, 60 * 60_000).catch(() => null)
  const coinId = info?.data?.attributes?.coingecko_coin_id
  const symbol = info?.data?.attributes?.symbol
  if (!coinId || !symbol) return null

  const stockIds = await getStockCoinIds()
  if (!stockIds.has(coinId)) return null

  const rwa = await findRwa(coinId, symbol)
  if (!rwa?.tokens) return null

  const aggregate = num(rwa.tokenized_market_data?.current_price)
  const solanaTokens = rwa.tokens.filter((token) => token.platforms?.solana).slice(0, MAX_SOLANA_TOKENS)
  const otherChains = new Set(rwa.tokens.flatMap((token) => Object.keys(token.platforms ?? {}).filter((chain) => chain !== 'solana'))).size

  const rows = (
    await Promise.all(
      solanaTokens.map(async (token): Promise<StockIssuerRow | null> => {
        const address = token.platforms!.solana!
        const data = await cg<TokenDataResponse>(`/onchain/networks/solana/tokens/${address}`, TOKEN_TTL).catch(() => null)
        const attributes = data?.data?.attributes
        const depth = num(attributes?.total_reserve_in_usd) ?? 0
        const price = num(attributes?.price_usd)
        return {
          mint: address,
          coinId: token.id,
          symbol: token.symbol.toUpperCase(),
          name: token.name,
          issuer: token.issuer_details?.name ?? null,
          priceUsd: price,
          premiumPct: price !== null && aggregate ? (price / aggregate - 1) * 100 : null,
          depthUsd: depth,
          volume24hUsd: num(attributes?.volume_usd?.h24) ?? 0,
          safeSizeUsd: depth > 0 ? safeSizeUsd(depth, LIMIT_PCT) : 0,
          current: address === mint,
        }
      }),
    )
  ).filter((row): row is StockIssuerRow => row !== null)

  rows.sort((a, b) => b.depthUsd - a.depthUsd)
  return {
    assetId: rwa.id,
    assetName: rwa.name,
    assetSymbol: rwa.symbol.toUpperCase(),
    aggregatePriceUsd: aggregate,
    aggregateChange24hPct: num(rwa.tokenized_market_data?.price_change_percentage_24h),
    limitPct: LIMIT_PCT,
    otherChains,
    rows,
    updatedAt: new Date().toISOString(),
  }
}
