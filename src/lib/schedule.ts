import { api, ApiError } from '@/lib/api'
import { base58Encode, parseTransaction } from '@/lib/txParse'
import { base64ToBytes, bytesToBase64 } from '@/lib/base64'

// Scheduled sales: one approval, then Jupiter's keeper sells one round at a time. The access token Jupiter issues
// after you sign in is kept in memory only. It is never written to storage, so closing the tab signs you out.

export interface Session {
  accessToken: string
  refreshToken: string
  expiresAt: number
}

interface TokenResponse {
  accessToken: string
  refreshToken: string
  expiresAt: string
}

const sessions = new Map<string, Session>()
const SKEW_MS = 30_000

function toSession(response: TokenResponse): Session {
  return { accessToken: response.accessToken, refreshToken: response.refreshToken, expiresAt: Date.parse(response.expiresAt) }
}

export function hasSession(wallet: string): boolean {
  const session = sessions.get(wallet)
  return Boolean(session && session.expiresAt - SKEW_MS > Date.now())
}

export function forgetSession(wallet: string): void {
  sessions.delete(wallet)
}

const post = (path: string, body: unknown, token?: string) =>
  api<never>(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  })

// The memo program ids a sign-in transaction may use. A sign-in must never carry value or call anything else.
const MEMO_PROGRAMS = new Set(['MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr', 'Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo', 'ComputeBudget111111111111111111111111111111'])

export interface Signers {
  address: string
  canSignMessage: boolean
  signMessage: (message: Uint8Array) => Promise<Uint8Array>
  signTransaction: (bytes: Uint8Array) => Promise<Uint8Array>
}

/** Prove you own the address to Jupiter. Nothing is sent to the chain and no funds can move. */
async function signIn(signers: Signers): Promise<Session> {
  const { address } = signers
  const type = signers.canSignMessage ? 'message' : 'transaction'
  const challenge = await post('/schedule/challenge', { wallet: address, type }) as unknown as { challenge?: string; transaction?: string }

  if (type === 'message') {
    const text = challenge.challenge ?? ''
    if (!text.startsWith('Sign this message to authenticate with Jupiter') || !text.includes(address) || text.length > 600) {
      throw new Error('The sign-in message was not what we expected, so it was not sent to your wallet.')
    }
    const signature = await signers.signMessage(new TextEncoder().encode(text))
    return toSession(await post('/schedule/verify', { wallet: address, type, signature: base58Encode(signature) }))
  }

  // Wallets that cannot sign messages sign a transaction that is never sent. Make sure it really cannot do anything.
  const encoded = challenge.transaction ?? ''
  const parsed = parseTransaction(base64ToBytes(encoded))
  const harmless = parsed.instructions.every((instruction) => MEMO_PROGRAMS.has(instruction.program)) && parsed.staticKeys[0] === address
  if (!harmless) throw new Error('The sign-in transaction did more than prove ownership, so it was not sent to your wallet.')
  const signed = await signers.signTransaction(base64ToBytes(encoded))
  return toSession(await post('/schedule/verify', { wallet: address, type, signedTransaction: bytesToBase64(signed) }))
}

/** A valid access token for this wallet: reuse, refresh, or sign in again. */
export async function ensureSession(signers: Signers): Promise<string> {
  const current = sessions.get(signers.address)
  if (current && current.expiresAt - SKEW_MS > Date.now()) return current.accessToken
  if (current) {
    try {
      const refreshed = toSession(await post('/schedule/refresh', { refreshToken: current.refreshToken }))
      sessions.set(signers.address, refreshed)
      return refreshed.accessToken
    } catch {
      sessions.delete(signers.address)
    }
  }
  const fresh = await signIn(signers)
  sessions.set(signers.address, fresh)
  return fresh.accessToken
}

/** Run a call with the token. On a rejected token, sign in once more and retry. */
export async function withSession<T>(signers: Signers, run: (token: string) => Promise<T>): Promise<T> {
  const token = await ensureSession(signers)
  try {
    return await run(token)
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'unauthorized') {
      forgetSession(signers.address)
      return run(await ensureSession(signers))
    }
    throw error
  }
}

export interface Vault {
  userPubkey: string
  vaultPubkey: string
}

export interface Craft {
  transaction: string
  requestId: string
  receiverAddress: string
  mint: string
  amount: string
  inputTokenAccount: string
  amountRaw: string
  decimals: number
  priceUsd: number | null
}

export interface ScheduleOrder {
  id: string
  inputMint: string
  inputAmountInitial: string
  inputAmountRemaining: string
  amountPerRound: string
  outputAmountTotal: string
  numberOfRounds: number
  roundsFilled: number
  fillPercent: number
  intervalSeconds: number
  nextFillAt: string | null
  lastFillAt: string | null
  state: string
  displayState: string
  orderType: string
  minPriceUsd: number | null
  createdAt: string
}

const get = <T,>(path: string, token: string) => api<T>(path, { headers: { authorization: `Bearer ${token}` } })

export const scheduleApi = {
  vault: (token: string) => get<Vault>('/schedule/vault', token),
  craft: (token: string, body: { userAddress: string; mint: string; totalUsd: number }) => post('/schedule/craft', body, token) as unknown as Promise<Craft>,
  create: (
    token: string,
    body: {
      depositRequestId: string
      depositSignedTx: string
      userPubkey: string
      inputMint: string
      inputAmount: string
      orderCount: number
      intervalSeconds: number
      floorUsd: number | null
    },
  ) => post('/schedule/create', body, token) as unknown as Promise<{ id: string; txSignature: string }>,
  orders: (token: string, state: 'active' | 'past') => get<{ orders: ScheduleOrder[] }>(`/schedule/orders?state=${state}`, token),
  cancel: (token: string, id: string) =>
    post(`/schedule/cancel/${encodeURIComponent(id)}`, {}, token) as unknown as Promise<{ id: string; transaction: string; requestId: string; refundAmount?: string; roundsRemaining?: number }>,
  confirmCancel: (token: string, id: string, body: { signedTransaction: string; cancelRequestId: string }) =>
    post(`/schedule/confirm-cancel/${encodeURIComponent(id)}`, body, token) as unknown as Promise<{ id: string; txSignature: string }>,
}

/** Jupiter will not run a round worth less than this, as of today. It can change, and the server reports the real limit. */
export const APPROX_MIN_ROUND_USD = 10
