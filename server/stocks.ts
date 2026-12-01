import { cg, num } from './coingecko'

// Tokenized stocks are found through Coingecko's "tokenized-stock" coin category, so nothing is hardcoded.
const HOUR = 60 * 60_000
const PER_PAGE = 250
const MAX_PAGES = 4

interface MarketCoin {
  id: string
  name: string
  symbol: string
  image: string | null
  current_price: number | null
  price_change_percentage_24h: number | null
  market_cap: number | null
}

interface CoinDetail {
  platforms?: Record<string, string | undefined>
}

/** Coin ids of every tokenized stock Coingecko lists. */
export async function getStockCoinIds(): Promise<Set<string>> {
  const ids = new Set<string>()
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const rows = await cg<MarketCoin[]>(`/coins/markets?vs_currency=usd&category=tokenized-stock&per_page=${PER_PAGE}&page=${page}`, HOUR)
    for (const row of rows) ids.add(row.id)
    if (rows.length < PER_PAGE) break
  }
  return ids
}

export interface FeaturedStock {
  coinId: string
  mint: string
  name: string
  symbol: string
  imageUrl: string | null
  priceUsd: number | null
  change24hPct: number | null
}

/** The largest tokenized stock by market cap that trades on Solana. */
export async function getFeaturedStock(): Promise<FeaturedStock | null> {
  const rows = await cg<MarketCoin[]>(`/coins/markets?vs_currency=usd&category=tokenized-stock&per_page=12&page=1&order=market_cap_desc`, HOUR)
  for (const row of rows) {
    const detail = await cg<CoinDetail>(
      `/coins/${row.id}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false&sparkline=false`,
      HOUR,
    ).catch(() => null)
    const mint = detail?.platforms?.solana
    if (mint) {
      return {
        coinId: row.id,
        mint,
        name: row.name,
        symbol: row.symbol.toUpperCase(),
        imageUrl: row.image,
        priceUsd: num(row.current_price),
        change24hPct: num(row.price_change_percentage_24h),
      }
    }
  }
  return null
}
