export interface SwapOrder {
  transaction: string
  requestId: string
  router: string
  transactionVersion: number
  mint: string
  symbol: string | null
  inputAmount: number
  /** The exact amount being sold, in the token's smallest units. */
  inputRaw: string
  signatureFeePayer: string | null
  outputUsdc: number
  sizeUsd: number
  priceImpactPct: number | null
  slippageBps: number | null
  feeBps: number | null
  expireAt: number | null
  estimate: { impactPct: number | null; receiveUsd: number | null }
  fetchedAt: number
}

export interface SwapResult {
  status: 'Success' | 'Failed'
  signature: string | null
  code: number | null
  error: string | null
  receivedUsdc: number | null
}

/** Jupiter asks that a transaction be signed soon after the order is built, as prices move. */
export const QUOTE_TTL_MS = 30_000

export const ROUTER_LABEL: Record<string, string> = {
  metis: 'Jupiter (Metis)',
  jupiterz: 'Jupiter (JupiterZ)',
  dflow: 'DFlow',
  okx: 'OKX',
}

/** Circle's native USDC mint on Solana mainnet, from developers.circle.com/stablecoins/usdc-contract-addresses. */
export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
