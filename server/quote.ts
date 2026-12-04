import { jupiter, sizeToRaw, SwapError, USDC } from './swap'

// Quote-only calls to Jupiter (no wallet, nothing signed). They are used to check our own estimate
// against what a real router would give for the same sale.
const CACHE_TTL_MS = 60_000
// Jupiter's key-free limit is lower than its keyed limit, so calls are spaced out to stay under it.
const GAP_MS = () => (process.env.JUPITER_API_KEY ? 1_100 : 2_100)

interface QuoteResponse {
  outAmount: string
  router?: string
  priceImpact?: number
  inUsdValue?: number
  outUsdValue?: number
  feeBps?: number
}

export interface JupiterQuote {
  mint: string
  sizeUsd: number
  outputUsdc: number
  /** Price impact in percent, always positive. */
  priceImpactPct: number | null
  router: string | null
  feeBps: number | null
  fetchedAt: number
}

const cache = new Map<string, { value: JupiterQuote; expiresAt: number }>()
let chain: Promise<unknown> = Promise.resolve()
let lastCallAt = 0

/** Run quote calls one at a time with a gap between them. */
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = chain.then(async () => {
    const wait = lastCallAt + GAP_MS() - Date.now()
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
    try {
      return await job()
    } finally {
      lastCallAt = Date.now()
    }
  })
  chain = run.catch(() => undefined)
  return run
}

export async function getJupiterQuote(mintInput: string, sizeUsd: number): Promise<JupiterQuote> {
  const { mint, amount } = await sizeToRaw(mintInput, sizeUsd)
  const key = `${mint}:${Math.round(sizeUsd)}`
  const hit = cache.get(key)
  if (hit && hit.expiresAt > Date.now()) return hit.value

  const value = await enqueue(async () => {
    const query = new URLSearchParams({ inputMint: mint, outputMint: USDC.mint, amount: amount.toString() })
    const quote = await jupiter<QuoteResponse>(`/order?${query.toString()}`)
    if (!quote.outAmount) throw new SwapError(422, 'No route was found for this size.')
    const result: JupiterQuote = {
      mint,
      sizeUsd,
      outputUsdc: Number(quote.outAmount) / 10 ** USDC.decimals,
      priceImpactPct: typeof quote.priceImpact === 'number' ? Math.abs(quote.priceImpact) : null,
      router: quote.router ?? null,
      feeBps: quote.feeBps ?? null,
      fetchedAt: Date.now(),
    }
    return result
  })
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS })
  return value
}
