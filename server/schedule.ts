import { SwapError, sizeToRaw } from './swap'

// Scheduled sales use Jupiter's Trigger V2 DCA orders. The tokens are deposited into a vault that Jupiter
// manages, and Jupiter's keeper sells one round at a time. This server only forwards a fixed set of calls.
// It never stores or logs an access token: the browser keeps it and sends it with each request.
const BASE_URL = 'https://api.jup.ag/trigger/v2'
const NATIVE_SOL = '11111111111111111111111111111111'
const WRAPPED_SOL = 'So11111111111111111111111111111111111111112'
// Circle's native USDC mint on Solana mainnet (developers.circle.com/stablecoins/usdc-contract-addresses).
const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'

const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const ID = /^[\w-]{8,64}$/
const JWT = /^[\w-]{10,2000}\.[\w-]{10,2000}\.[\w-]{10,2000}$/
const OPAQUE = /^[\w.~+/=-]{8,1000}$/
const BASE64 = /^[A-Za-z0-9+/=]{100,8000}$/
const SIGNATURE = /^[1-9A-HJ-NP-Za-km-z]{60,100}$/

export interface ScheduleResult {
  status: number
  body: unknown
}

interface JupiterError {
  error?: string
  message?: string
}

async function jupiter<T>(path: string, options: { method?: 'GET' | 'POST'; body?: unknown; bearer?: string | null } = {}): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json' }
  const key = process.env.JUPITER_API_KEY
  if (key) headers['x-api-key'] = key
  if (options.bearer) headers.authorization = `Bearer ${options.bearer}`
  if (options.body !== undefined) headers['content-type'] = 'application/json'

  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: AbortSignal.timeout(20_000),
    })
  } catch {
    throw new SwapError(502, 'Jupiter could not be reached. Try again in a moment.')
  }

  const text = await response.text()
  let data: unknown = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }
  if (!response.ok) {
    const detail = data as JupiterError | null
    const message = detail?.error ?? detail?.message ?? 'Jupiter rejected the request.'
    if (response.status === 401) throw new SwapError(401, 'Sign in again to continue.')
    if (response.status === 429) throw new SwapError(429, 'Jupiter is rate limiting requests. Wait a moment and try again.')
    throw new SwapError(response.status >= 500 ? 502 : 422, message.slice(0, 300))
  }
  return data as T
}

function str(input: Record<string, unknown>, key: string): string {
  return typeof input[key] === 'string' ? (input[key]) : ''
}

function wallet(input: Record<string, unknown>, key = 'wallet'): string {
  const value = str(input, key)
  if (!ADDRESS.test(value)) throw new SwapError(400, 'Provide a valid wallet address.')
  return value
}

function bearerOf(token: string | null): string {
  if (!token || !JWT.test(token)) throw new SwapError(401, 'Sign in again to continue.')
  return token
}

function wholeNumber(value: unknown, min: number, max: number, name: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new SwapError(400, `${name} must be a whole number from ${min} to ${max}.`)
  }
  return value
}

export function scheduleStatus() {
  return { enabled: true, keyConfigured: Boolean(process.env.JUPITER_API_KEY) }
}

/** Handles one /schedule/* request. `parts` is the path after /schedule. */
export async function handleSchedule(method: string, parts: string[], search: URLSearchParams, body: unknown, token: string | null): Promise<ScheduleResult> {
  const input = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const [action, id] = parts

  if (method === 'GET' && action === 'status' && parts.length === 1) return { status: 200, body: scheduleStatus() }

  if (method === 'POST' && action === 'challenge' && parts.length === 1) {
    const type = str(input, 'type') === 'transaction' ? 'transaction' : 'message'
    const result = await jupiter('/auth/challenge', { method: 'POST', body: { walletPubkey: wallet(input), type } })
    return { status: 200, body: result }
  }

  if (method === 'POST' && action === 'verify' && parts.length === 1) {
    const type = str(input, 'type') === 'transaction' ? 'transaction' : 'message'
    const payload: Record<string, unknown> = { type, walletPubkey: wallet(input), authMode: 'access_refresh' }
    if (type === 'message') {
      const signature = str(input, 'signature')
      if (!SIGNATURE.test(signature)) throw new SwapError(400, 'Invalid signature.')
      payload.signature = signature
    } else {
      const signed = str(input, 'signedTransaction')
      if (!BASE64.test(signed)) throw new SwapError(400, 'Invalid signed transaction.')
      payload.signedTransaction = signed
    }
    return { status: 200, body: await jupiter('/auth/verify', { method: 'POST', body: payload }) }
  }

  if (method === 'POST' && action === 'refresh' && parts.length === 1) {
    const refreshToken = str(input, 'refreshToken')
    if (!OPAQUE.test(refreshToken)) throw new SwapError(400, 'Invalid refresh token.')
    return { status: 200, body: await jupiter('/auth/refresh', { method: 'POST', body: { refreshToken } }) }
  }

  if (method === 'GET' && action === 'vault' && parts.length === 1) {
    const bearer = bearerOf(token)
    try {
      return { status: 200, body: await jupiter('/vault', { bearer }) }
    } catch (error) {
      if (error instanceof SwapError && error.status === 422) return { status: 200, body: await jupiter('/vault/register', { bearer }) }
      throw error
    }
  }

  if (method === 'POST' && action === 'craft' && parts.length === 1) {
    const bearer = bearerOf(token)
    const user = wallet(input, 'userAddress')
    const mint = str(input, 'mint')
    const totalUsd = typeof input.totalUsd === 'number' ? input.totalUsd : NaN
    if (!ADDRESS.test(mint) || !Number.isFinite(totalUsd) || totalUsd <= 0 || totalUsd > 1e9) throw new SwapError(400, 'Provide a token and a total size.')
    if (mint === NATIVE_SOL || mint === WRAPPED_SOL) throw new SwapError(422, 'Scheduling works for tokens, not SOL. Use the single sale for SOL.')
    if (mint === USDC_MINT) throw new SwapError(422, 'This token is already USDC.')
    const { amount, decimals, depth } = await sizeToRaw(mint, totalUsd)
    const craft = await jupiter<Record<string, unknown>>('/deposit/craft', {
      method: 'POST',
      bearer,
      body: { inputMint: mint, outputMint: USDC_MINT, userAddress: user, amount: amount.toString(), orderType: 'dca' },
    })
    return { status: 200, body: { ...craft, amountRaw: amount.toString(), decimals, priceUsd: depth.priceUsd } }
  }

  if (method === 'POST' && action === 'create' && parts.length === 1) {
    const bearer = bearerOf(token)
    const depositRequestId = str(input, 'depositRequestId')
    const depositSignedTx = str(input, 'depositSignedTx')
    const inputMint = str(input, 'inputMint')
    const inputAmount = str(input, 'inputAmount')
    if (!ID.test(depositRequestId) || !BASE64.test(depositSignedTx) || !ADDRESS.test(inputMint) || !/^\d{1,30}$/.test(inputAmount)) {
      throw new SwapError(400, 'The schedule request is incomplete.')
    }
    const orderCount = wholeNumber(input.orderCount, 2, 200, 'Rounds')
    const intervalSeconds = wholeNumber(input.intervalSeconds, 60, 7 * 24 * 3600, 'Interval')
    const floor = input.floorUsd
    const payload: Record<string, unknown> = {
      depositRequestId,
      depositSignedTx,
      userPubkey: wallet(input, 'userPubkey'),
      inputMint,
      outputMint: USDC_MINT,
      inputAmount,
      orderCount,
      intervalSeconds,
      orderType: 'time_based',
    }
    if (typeof floor === 'number' && Number.isFinite(floor) && floor > 0) {
      payload.orderType = 'price_conditional'
      payload.triggerMint = inputMint
      payload.minPriceUsd = floor
    }
    return { status: 200, body: await jupiter('/orders/dca', { method: 'POST', bearer, body: payload }) }
  }

  if (method === 'GET' && action === 'orders' && parts.length === 1) {
    const bearer = bearerOf(token)
    const state = search.get('state') === 'past' ? 'past' : 'active'
    return { status: 200, body: await jupiter(`/orders/history/dca?state=${state}&limit=20&sort=created_at&dir=desc`, { bearer }) }
  }

  if (method === 'POST' && action === 'cancel' && id && ID.test(id) && parts.length === 2) {
    const bearer = bearerOf(token)
    return { status: 200, body: await jupiter(`/orders/dca/cancel/${id}`, { method: 'POST', bearer }) }
  }

  if (method === 'POST' && action === 'confirm-cancel' && id && ID.test(id) && parts.length === 2) {
    const bearer = bearerOf(token)
    const signedTransaction = str(input, 'signedTransaction')
    const cancelRequestId = str(input, 'cancelRequestId')
    if (!BASE64.test(signedTransaction) || !ID.test(cancelRequestId)) throw new SwapError(400, 'The cancel request is incomplete.')
    return { status: 200, body: await jupiter(`/orders/dca/confirm-cancel/${id}`, { method: 'POST', bearer, body: { signedTransaction, cancelRequestId } }) }
  }

  return { status: 404, body: { error: 'Not found.' } }
}

