// Thin Coingecko Pro API client. Runs on the server only: the key never reaches the browser.
const BASE_URL = 'https://pro-api.coingecko.com/api/v3'
const MAX_CONCURRENT = 4

export class UpstreamError extends Error {
  status: number
  retryAfterSeconds?: number

  constructor(status: number, message: string, retryAfterSeconds?: number) {
    super(message)
    this.status = status
    this.retryAfterSeconds = retryAfterSeconds
  }
}

interface CacheEntry {
  expiresAt: number
  value: unknown
}

const cache = new Map<string, CacheEntry>()
const inflight = new Map<string, Promise<unknown>>()
const waiting: Array<() => void> = []
let active = 0

async function acquire(): Promise<void> {
  if (active < MAX_CONCURRENT) {
    active += 1
    return
  }
  await new Promise<void>((resolve) => waiting.push(resolve))
  active += 1
}

function release(): void {
  active -= 1
  waiting.shift()?.()
}

async function request(path: string): Promise<unknown> {
  const key = process.env.COINGECKO_API_KEY
  if (!key) throw new UpstreamError(500, 'COINGECKO_API_KEY is not set on the server.')

  await acquire()
  try {
    let response: Response
    try {
      response = await fetch(`${BASE_URL}${path}`, { headers: { 'x-cg-pro-api-key': key, accept: 'application/json' } })
    } catch {
      throw new UpstreamError(502, 'Could not reach Coingecko API.')
    }
    if (response.status === 429) {
      const retry = Number(response.headers.get('retry-after'))
      throw new UpstreamError(429, 'Coingecko API rate limit reached.', Number.isFinite(retry) && retry > 0 ? retry : undefined)
    }
    if (!response.ok) throw new UpstreamError(response.status, `Coingecko API responded with ${response.status}.`)
    return (await response.json()) as unknown
  } finally {
    release()
  }
}

/** GET a Coingecko path with an in-memory cache and request de-duplication. */
export async function cg<T>(path: string, ttlMs: number): Promise<T> {
  const hit = cache.get(path)
  if (hit && hit.expiresAt > Date.now()) return hit.value as T

  const pending = inflight.get(path)
  if (pending) return (await pending) as T

  const promise = request(path)
    .then((value) => {
      cache.set(path, { value, expiresAt: Date.now() + ttlMs })
      return value
    })
    .finally(() => inflight.delete(path))
  inflight.set(path, promise)
  return (await promise) as T
}

export const num = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}
