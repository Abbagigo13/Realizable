import { impactPct, realizableUsd } from './analysis'
import { UpstreamError } from './coingecko'
import { getTokenDepth } from './token'

// Swaps use Jupiter Swap API V2. The server builds the order and relays the signed transaction.
// It never sees a private key: the browser wallet signs, and a signed transaction cannot be changed.
const BASE_URL = 'https://api.jup.ag/swap/v2'
// Circle's native USDC mint on Solana mainnet (developers.circle.com/stablecoins/usdc-contract-addresses).
const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const USDC_DECIMALS = 6
const NATIVE_SOL = '11111111111111111111111111111111'
const WRAPPED_SOL = 'So11111111111111111111111111111111111111112'

export class SwapError extends Error {
  status: number
  code?: number

  constructor(status: number, message: string, code?: number) {
    super(message)
    this.status = status
    this.code = code
  }
}

interface OrderResponse {
  transaction: string | null
  requestId: string
  router: string
  inAmount: string
  outAmount: string
  inUsdValue?: number
  outUsdValue?: number
  /** Percentage points, negative when the price moved against you. */
  priceImpact?: number
  slippageBps?: number
  feeBps?: number
  signatureFeePayer?: string | null
  transactionVersion?: number
  lastValidBlockHeight?: number
  expireAt?: string | number
  errorCode?: number
  errorMessage?: string
}

interface ExecuteResponse {
  status: 'Success' | 'Failed'
  signature?: string
  code?: number
  error?: string
  inputAmountResult?: string
  outputAmountResult?: string
}

export async function jupiter<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json', ...(init?.body ? { 'content-type': 'application/json' } : {}) }
  const key = process.env.JUPITER_API_KEY
  if (key) headers['x-api-key'] = key
  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, { ...init, headers })
  } catch {
    throw new SwapError(502, 'Could not reach the swap service.')
  }
  if (response.status === 429) {
    throw new UpstreamError(429, 'The swap service is rate limiting requests.', Number(response.headers.get('retry-after')) || undefined)
  }
  const text = await response.text()
  let body: unknown = null
  try {
    body = JSON.parse(text)
  } catch {
    body = null
  }
  if (!response.ok) {
    const message = (body as { error?: string; message?: string } | null)?.error ?? (body as { message?: string } | null)?.message
    throw new SwapError(response.status >= 500 ? 502 : 422, message ?? `The swap service responded with ${response.status}.`)
  }
  return body as T
}

const toRaw = (usd: number, price: number, decimals: number): bigint => BigInt(Math.floor((usd / price) * 10 ** decimals))

/** Turn a USD amount of a token into raw token units at the current pool price. */
export async function sizeToRaw(mintInput: string, sizeUsd: number) {
  const mint = mintInput === NATIVE_SOL ? WRAPPED_SOL : mintInput
  if (mint === USDC_MINT) throw new SwapError(422, 'This token is already USDC.')

  const depth = await getTokenDepth(mint)
  if (depth.priceUsd === null || depth.priceUsd <= 0 || depth.decimals === null) {
    throw new SwapError(422, 'No price is available for this token, so a swap cannot be sized.')
  }
  const amount = toRaw(sizeUsd, depth.priceUsd, depth.decimals)
  if (amount <= 0n) throw new SwapError(422, 'That amount is too small to swap.')
  return { mint, amount, depth, decimals: depth.decimals }
}

export const USDC = { mint: USDC_MINT, decimals: USDC_DECIMALS }

export async function buildOrder(mintInput: string, taker: string, sizeUsd: number) {
  const { mint, amount, depth } = await sizeToRaw(mintInput, sizeUsd)

  const query = new URLSearchParams({ inputMint: mint, outputMint: USDC_MINT, amount: amount.toString(), taker })
  const order = await jupiter<OrderResponse>(`/order?${query.toString()}`)

  if (!order.transaction) {
    throw new SwapError(422, order.errorMessage ?? 'No route could be built for this swap.', order.errorCode)
  }

  const expireAt = order.expireAt === undefined ? null : typeof order.expireAt === 'number' ? order.expireAt : Date.parse(order.expireAt)
  return {
    transaction: order.transaction,
    requestId: order.requestId,
    router: order.router,
    transactionVersion: order.transactionVersion ?? 0,
    mint,
    symbol: depth.symbol,
    inputAmount: Number(amount) / 10 ** (depth.decimals ?? 0),
    inputRaw: amount.toString(),
    outputUsdc: Number(order.outAmount) / 10 ** USDC_DECIMALS,
    sizeUsd,
    priceImpactPct: typeof order.priceImpact === 'number' ? Math.abs(order.priceImpact) : null,
    slippageBps: order.slippageBps ?? null,
    feeBps: order.feeBps ?? null,
    signatureFeePayer: order.signatureFeePayer ?? null,
    expireAt: Number.isFinite(expireAt) ? expireAt : null,
    // Our own estimate for the same sale, so the screen can show both side by side.
    estimate: {
      impactPct: depth.totalLiquidityUsd > 0 ? impactPct(sizeUsd, depth.totalLiquidityUsd) : null,
      receiveUsd: depth.totalLiquidityUsd > 0 ? realizableUsd(sizeUsd, depth.totalLiquidityUsd) : null,
    },
    fetchedAt: Date.now(),
  }
}

export async function executeOrder(signedTransaction: string, requestId: string) {
  const result = await jupiter<ExecuteResponse>('/execute', {
    method: 'POST',
    body: JSON.stringify({ signedTransaction, requestId }),
  })
  return {
    status: result.status,
    signature: result.signature ?? null,
    code: result.code ?? null,
    error: result.error ?? null,
    receivedUsdc: result.outputAmountResult ? Number(result.outputAmountResult) / 10 ** USDC_DECIMALS : null,
  }
}
