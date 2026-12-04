import { cg, num } from './coingecko'

interface IncludedToken {
  id: string
  type: string
  attributes: { address: string; name: string; symbol: string; image_url?: string | null }
}

interface SearchPool {
  attributes: {
    reserve_in_usd?: string | null
    volume_usd?: { h24?: string | null }
    base_token_price_usd?: string | null
    quote_token_price_usd?: string | null
  }
  relationships: {
    base_token: { data: { id: string } }
    quote_token: { data: { id: string } }
  }
}

interface SearchResponse {
  data?: SearchPool[]
  included?: IncludedToken[]
}

export interface TokenMatch {
  mint: string
  symbol: string
  name: string
  imageUrl: string | null
  priceUsd: number | null
  /** Size of the token's largest pool, both sides, in USD. */
  liquidityUsd: number
  volume24hUsd: number
}

const TTL = 60_000
const MAX_RESULTS = 8

/** Find Solana tokens by name or symbol, most liquid first. */
export async function searchTokens(query: string): Promise<TokenMatch[]> {
  const needle = query.trim().toLowerCase()
  const response = await cg<SearchResponse>(
    `/onchain/search/pools?query=${encodeURIComponent(query.trim())}&network=solana&include=base_token,quote_token&page=1`,
    TTL,
  )
  const tokens = new Map((response.included ?? []).filter((t) => t.type === 'token').map((t) => [t.id, t.attributes]))
  const found = new Map<string, TokenMatch>()

  for (const pool of response.data ?? []) {
    const reserve = num(pool.attributes.reserve_in_usd) ?? 0
    const volume = num(pool.attributes.volume_usd?.h24) ?? 0
    const sides = [
      { id: pool.relationships.base_token.data.id, price: num(pool.attributes.base_token_price_usd) },
      { id: pool.relationships.quote_token.data.id, price: num(pool.attributes.quote_token_price_usd) },
    ]
    for (const side of sides) {
      const token = tokens.get(side.id)
      if (!token) continue
      // A pool's other side (often USDC or SOL) appears in every result, so keep only tokens that match what was typed.
      if (!token.symbol.toLowerCase().includes(needle) && !token.name.toLowerCase().includes(needle)) continue
      const existing = found.get(token.address)
      if (!existing) {
        found.set(token.address, {
          mint: token.address,
          symbol: token.symbol,
          name: token.name,
          imageUrl: token.image_url && !token.image_url.includes('missing') ? token.image_url : null,
          priceUsd: side.price,
          liquidityUsd: reserve,
          volume24hUsd: volume,
        })
      } else {
        existing.volume24hUsd += volume
        if (reserve > existing.liquidityUsd) {
          existing.liquidityUsd = reserve
          existing.priceUsd = side.price ?? existing.priceUsd
        }
      }
    }
  }
  return [...found.values()].sort((a, b) => b.liquidityUsd - a.liquidityUsd).slice(0, MAX_RESULTS)
}
