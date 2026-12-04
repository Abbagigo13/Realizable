import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { UpstreamError } from './coingecko'
import { matchOrigin, parseOrigins } from './cors'
import { getExamples } from './example'
import { getPortfolio } from './portfolio'
import { getTokenReport } from './token'
import { getJupiterQuote } from './quote'
import { getStockComparison } from './stockCompare'
import { searchTokens } from './search'
import { serveStatic, staticEnabled } from './static'
import { openStream } from './stream'
import { handleSchedule } from './schedule'
import { SwapError, buildOrder, executeOrder } from './swap'
import { PlanError, planUnwind } from './unwind'

const PORT = Number(process.env.PORT ?? 3001)
const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const MAX_BODY_BYTES = 12_000
const SWAP_LIMIT_PER_MINUTE = 20
const SCHEDULE_LIMIT_PER_MINUTE = 60
const ORIGINS = parseOrigins(process.env.ALLOWED_ORIGINS)
const API_LIMIT_PER_MINUTE = 120
const MAX_STREAMS_PER_CLIENT = 3
const swapHits = new Map<string, number[]>()
const streamsOpen = new Map<string, number>()

// Forget old request times so the map cannot grow without limit.
setInterval(() => {
  const cutoff = Date.now() - 60_000
  for (const [key, times] of swapHits) {
    if (times.every((t) => t < cutoff)) swapHits.delete(key)
  }
}, 5 * 60_000).unref()

function clientOf(req: IncomingMessage): string {
  return String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress ?? 'unknown').split(',')[0].trim()
}

// A small per-client limit on swap routes, so the server cannot be used as a free relay.
function swapAllowed(req: IncomingMessage, bucket = 'swap', limit = SWAP_LIMIT_PER_MINUTE): boolean {
  const client = `${bucket}:${clientOf(req)}`
  const now = Date.now()
  const recent = (swapHits.get(client) ?? []).filter((t) => now - t < 60_000)
  recent.push(now)
  swapHits.set(client, recent)
  return recent.length <= limit
}

function send(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}) {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers })
  res.end(JSON.stringify(body))
}

function fail(res: ServerResponse, error: unknown) {
  if (error instanceof UpstreamError) {
    if (error.status === 429) {
      const headers: Record<string, string> = error.retryAfterSeconds ? { 'retry-after': String(error.retryAfterSeconds) } : {}
      return send(res, 429, { error: error.message }, headers)
    }
    // Coingecko answers 400 or 404 for an address it does not know.
    if (error.status === 400 || error.status === 404) return send(res, 404, { error: 'No data was found for this address.' })
    if (error.status === 401 || error.status === 403) return send(res, 502, { error: 'The data provider rejected the server key.' })
    return send(res, error.status >= 500 ? 502 : error.status, { error: error.message })
  }
  if (error instanceof PlanError) return send(res, 422, { error: error.message })
  if (error instanceof SwapError) return send(res, error.status, { error: error.message, code: error.code ?? null })
  console.error('Unexpected error', error instanceof Error ? error.message : 'unknown')
  return send(res, 500, { error: 'Unexpected server error.' })
}

function readJson(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let size = 0
    const parts: Buffer[] = []
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new Error('too large'))
        req.destroy()
        return
      }
      parts.push(chunk)
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(parts).toString('utf8')) as unknown)
      } catch {
        reject(new Error('invalid json'))
      }
    })
    req.on('error', reject)
  })
}

const positive = (value: unknown, max: number): number | null => {
  const n = typeof value === 'string' ? Number(value) : typeof value === 'number' ? value : NaN
  return Number.isFinite(n) && n > 0 && n <= max ? n : null
}

async function route(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '/', 'http://localhost')

  // In production this process also serves the built site. The site calls the API under /api.
  const isApi = url.pathname === '/api' || url.pathname.startsWith('/api/')
  if (staticEnabled && !isApi) return serveStatic(req, res, url.pathname)
  const path = isApi ? url.pathname.slice(4) : url.pathname
  const parts = path.split('/').filter(Boolean)

  // Cross origin calls from a site hosted elsewhere. Only origins named in ALLOWED_ORIGINS get CORS headers.
  const origin = matchOrigin(req.headers.origin, ORIGINS)
  if (origin) {
    res.setHeader('access-control-allow-origin', origin)
    res.setHeader('access-control-expose-headers', 'retry-after')
    res.setHeader('vary', 'Origin')
  }
  if (req.method === 'OPTIONS') {
    if (!origin) return send(res, 403, { error: 'This origin is not allowed.' })
    res.writeHead(204, {
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': 'content-type, authorization',
      'access-control-max-age': '86400',
    })
    return void res.end()
  }

  // Every API route is rate limited per client, because each call can spend Coingecko API credits.
  if (parts[0] !== 'health' && !swapAllowed(req, 'api', API_LIMIT_PER_MINUTE)) {
    return send(res, 429, { error: 'Too many requests. Try again in a minute.' }, { 'retry-after': '60' })
  }

  if (req.method === 'GET' && parts[0] === 'health') return send(res, 200, { ok: true, keyConfigured: Boolean(process.env.COINGECKO_API_KEY) })

  if (req.method === 'GET' && parts[0] === 'stream' && parts.length === 1) {
    const mints = (url.searchParams.get('mints') ?? '').split(',').filter(Boolean)
    if (mints.length === 0 || !mints.every((m) => ADDRESS.test(m))) return send(res, 400, { error: 'Provide up to 5 valid token addresses in mints.' })
    const client = clientOf(req)
    const open = streamsOpen.get(client) ?? 0
    if (open >= MAX_STREAMS_PER_CLIENT) return send(res, 429, { error: 'Too many live watches are open from this connection.' }, { 'retry-after': '30' })
    streamsOpen.set(client, open + 1)
    res.on('close', () => {
      const left = (streamsOpen.get(client) ?? 1) - 1
      if (left <= 0) streamsOpen.delete(client)
      else streamsOpen.set(client, left)
    })
    return openStream(req, res, mints)
  }

  if (req.method === 'GET' && parts[0] === 'example' && parts.length === 1) return send(res, 200, await getExamples())

  if (req.method === 'GET' && parts[0] === 'stock' && parts.length === 2) {
    if (!ADDRESS.test(parts[1])) return send(res, 400, { error: 'Not a valid Solana address.' })
    const comparison = await getStockComparison(parts[1])
    return comparison ? send(res, 200, comparison) : send(res, 404, { error: 'This token is not a tokenized stock we can compare.' })
  }

  if (req.method === 'GET' && parts[0] === 'search' && parts.length === 1) {
    const q = (url.searchParams.get('q') ?? '').trim()
    if (q.length < 2 || q.length > 40) return send(res, 400, { error: 'Type 2 to 40 characters.' })
    return send(res, 200, { query: q, results: await searchTokens(q) })
  }

  if ((parts[0] === 'swap' || parts[0] === 'quote') && !swapAllowed(req)) return send(res, 429, { error: 'Too many swap requests. Try again in a minute.' }, { 'retry-after': '60' })

  if (parts[0] === 'schedule') {
    if (!swapAllowed(req, 'schedule', SCHEDULE_LIMIT_PER_MINUTE)) {
      return send(res, 429, { error: 'Too many requests. Try again in a minute.' }, { 'retry-after': '60' })
    }
    let body: unknown = null
    if (req.method === 'POST') {
      try {
        body = await readJson(req)
      } catch {
        return send(res, 400, { error: 'Send a small JSON body.' })
      }
    }
    const header = req.headers.authorization
    const token = typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7).trim() : null
    const result = await handleSchedule(req.method ?? 'GET', parts.slice(1), url.searchParams, body, token)
    return send(res, result.status, result.body)
  }

  if (req.method === 'GET' && parts[0] === 'quote' && parts.length === 1) {
    const mint = url.searchParams.get('mint') ?? ''
    const sizeUsd = positive(url.searchParams.get('sizeUsd'), 1e12)
    if (!ADDRESS.test(mint) || sizeUsd === null) return send(res, 400, { error: 'Provide mint and sizeUsd.' })
    return send(res, 200, await getJupiterQuote(mint, sizeUsd))
  }

  if (req.method === 'GET' && parts[0] === 'swap' && parts[1] === 'order' && parts.length === 2) {
    const mint = url.searchParams.get('mint') ?? ''
    const taker = url.searchParams.get('taker') ?? ''
    const sizeUsd = positive(url.searchParams.get('sizeUsd'), 1e9)
    if (!ADDRESS.test(mint) || !ADDRESS.test(taker) || sizeUsd === null) {
      return send(res, 400, { error: 'Provide mint, taker and sizeUsd.' })
    }
    return send(res, 200, await buildOrder(mint, taker, sizeUsd))
  }

  if (req.method === 'POST' && parts[0] === 'swap' && parts[1] === 'execute' && parts.length === 2) {
    let body: unknown
    try {
      body = await readJson(req)
    } catch {
      return send(res, 400, { error: 'Send a JSON body with signedTransaction and requestId.' })
    }
    const input = (body ?? {}) as Record<string, unknown>
    const signed = typeof input.signedTransaction === 'string' ? input.signedTransaction : ''
    const requestId = typeof input.requestId === 'string' ? input.requestId : ''
    if (!/^[A-Za-z0-9+/=]{100,8000}$/.test(signed) || !/^[\w-]{8,100}$/.test(requestId)) {
      return send(res, 400, { error: 'Invalid signedTransaction or requestId.' })
    }
    return send(res, 200, await executeOrder(signed, requestId))
  }

  if (req.method === 'GET' && parts[0] === 'portfolio' && parts.length === 2) {
    if (!ADDRESS.test(parts[1])) return send(res, 400, { error: 'Not a valid Solana address.' })
    return send(res, 200, await getPortfolio(parts[1]))
  }

  if (req.method === 'GET' && parts[0] === 'token' && parts.length === 2) {
    if (!ADDRESS.test(parts[1])) return send(res, 400, { error: 'Not a valid token address.' })
    const sizeParam = url.searchParams.get('sizeUsd')
    const limitParam = url.searchParams.get('limitPct')
    const size = sizeParam === null ? null : positive(sizeParam, 1e12)
    const limit = limitParam === null ? undefined : (positive(limitParam, 50) ?? undefined)
    if (sizeParam !== null && size === null) return send(res, 400, { error: 'sizeUsd must be a positive number.' })
    return send(res, 200, await getTokenReport(parts[1], size, limit))
  }

  if (req.method === 'POST' && parts[0] === 'unwind' && parts.length === 1) {
    let body: unknown
    try {
      body = await readJson(req)
    } catch {
      return send(res, 400, { error: 'Send a small JSON body.' })
    }
    const input = (body ?? {}) as Record<string, unknown>
    const mint = typeof input.mint === 'string' ? input.mint : ''
    const sizeUsd = positive(input.sizeUsd, 1e12)
    const maxImpactPct = positive(input.maxImpactPct, 50)
    if (!ADDRESS.test(mint) || sizeUsd === null || maxImpactPct === null) {
      return send(res, 400, { error: 'Provide mint, sizeUsd and maxImpactPct (between 0 and 50).' })
    }
    return send(res, 200, await planUnwind(mint, sizeUsd, maxImpactPct))
  }

  return send(res, 404, { error: 'Not found.' })
}

createServer((req, res) => {
  route(req, res).catch((error: unknown) => fail(res, error))
}).listen(PORT, () => {
  console.log(`Realizable server listening on :${PORT}${staticEnabled ? ' (serving the built site)' : ''}`)
})
