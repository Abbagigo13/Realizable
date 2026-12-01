import type { IncomingMessage, ServerResponse } from 'node:http'

// One shared upstream WebSocket to Coingecko, fanned out to browsers over Server-Sent Events.
// The API key stays on the server. Each upstream message costs API credits, so watching is
// opt-in, limited to a few tokens, and ends on its own after a fixed time.

const UPSTREAM = 'wss://stream.coingecko.com/v1'
const CHANNEL = JSON.stringify({ channel: 'OnchainSimpleTokenPrice' })
const MAX_TOKENS_PER_CLIENT = 5
const MAX_SESSION_MS = 10 * 60_000
const IDLE_CLOSE_MS = 30_000
const KEEPALIVE_MS = 15_000

export interface Tick {
  mint: string
  priceUsd: number | null
  /** Value of the token sitting in all of its pools, one side only. */
  depthUsd: number | null
  at: number
}

type Status = 'connecting' | 'live' | 'reconnecting' | 'unavailable'

interface Client {
  res: ServerResponse
  mints: Set<string>
}

interface UpstreamMessage {
  type?: string
  c?: string
  n?: string
  ta?: string
  p?: number | null
  tr?: number | null
  t?: number
}

const clients = new Set<Client>()
const refs = new Map<string, number>()
const latest = new Map<string, Tick>()
let socket: WebSocket | null = null
let subscribed = false
let status: Status = 'connecting'
let backoff = 1_000
let reconnectTimer: ReturnType<typeof setTimeout> | undefined
let idleTimer: ReturnType<typeof setTimeout> | undefined

const sse = (res: ServerResponse, event: string, data: unknown) => {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
}

function broadcastStatus(next: Status) {
  status = next
  for (const client of clients) sse(client.res, 'status', { state: next })
}

function sendTokens(action: 'set_tokens' | 'unset_tokens', mints: string[]) {
  if (!socket || socket.readyState !== WebSocket.OPEN || !subscribed || mints.length === 0) return
  socket.send(
    JSON.stringify({
      command: 'message',
      identifier: CHANNEL,
      data: JSON.stringify({ 'network_id:token_addresses': mints.map((m) => `solana:${m}`), action }),
    }),
  )
}

function connect() {
  const key = process.env.COINGECKO_API_KEY
  if (!key) {
    broadcastStatus('unavailable')
    return
  }
  subscribed = false
  broadcastStatus(status === 'live' ? 'reconnecting' : 'connecting')
  const ws = new WebSocket(`${UPSTREAM}?x_cg_pro_api_key=${encodeURIComponent(key)}`)
  socket = ws

  ws.onmessage = (event) => {
    let message: UpstreamMessage
    try {
      message = JSON.parse(String(event.data)) as UpstreamMessage
    } catch {
      return
    }
    if (message.type === 'welcome') {
      ws.send(JSON.stringify({ command: 'subscribe', identifier: CHANNEL }))
    } else if (message.type === 'confirm_subscription') {
      subscribed = true
      backoff = 1_000
      sendTokens('set_tokens', [...refs.keys()])
      broadcastStatus('live')
    } else if (message.c === 'G1' && message.n === 'solana' && message.ta) {
      const tick: Tick = {
        mint: message.ta,
        priceUsd: typeof message.p === 'number' ? message.p : null,
        depthUsd: typeof message.tr === 'number' ? message.tr : null,
        at: Date.now(),
      }
      latest.set(tick.mint, tick)
      for (const client of clients) if (client.mints.has(tick.mint)) sse(client.res, 'tick', tick)
    }
  }
  ws.onclose = () => {
    if (socket !== ws) return
    socket = null
    subscribed = false
    if (clients.size === 0) return
    broadcastStatus('reconnecting')
    reconnectTimer = setTimeout(connect, backoff)
    backoff = Math.min(backoff * 2, 30_000)
  }
  ws.onerror = () => {
    // onclose follows and handles the retry.
  }
}

function closeUpstream() {
  clearTimeout(reconnectTimer)
  const ws = socket
  socket = null
  subscribed = false
  latest.clear()
  ws?.close()
}

function release(client: Client) {
  if (!clients.delete(client)) return
  const dropped: string[] = []
  for (const mint of client.mints) {
    const left = (refs.get(mint) ?? 1) - 1
    if (left <= 0) {
      refs.delete(mint)
      latest.delete(mint)
      dropped.push(mint)
    } else {
      refs.set(mint, left)
    }
  }
  sendTokens('unset_tokens', dropped)
  if (clients.size === 0) {
    clearTimeout(idleTimer)
    idleTimer = setTimeout(() => {
      if (clients.size === 0) closeUpstream()
    }, IDLE_CLOSE_MS)
  }
}

export function openStream(req: IncomingMessage, res: ServerResponse, mints: string[]) {
  const wanted = [...new Set(mints)].slice(0, MAX_TOKENS_PER_CLIENT)
  res.writeHead(200, {
    'content-type': 'text/event-stream',
    'cache-control': 'no-store, no-transform',
    connection: 'keep-alive',
    'x-accel-buffering': 'no',
  })
  res.write('retry: 5000\n\n')

  const client: Client = { res, mints: new Set(wanted) }
  clients.add(client)
  clearTimeout(idleTimer)

  const added: string[] = []
  for (const mint of wanted) {
    const count = refs.get(mint) ?? 0
    refs.set(mint, count + 1)
    if (count === 0) added.push(mint)
  }

  sse(res, 'status', { state: status, maxSeconds: MAX_SESSION_MS / 1000, tokens: wanted.length })
  for (const mint of wanted) {
    const tick = latest.get(mint)
    if (tick) sse(res, 'tick', tick)
  }

  if (!socket) connect()
  else sendTokens('set_tokens', added)

  const keepalive = setInterval(() => res.write(': keepalive\n\n'), KEEPALIVE_MS)
  const limit = setTimeout(() => {
    sse(res, 'end', { reason: 'time_limit' })
    res.end()
  }, MAX_SESSION_MS)

  req.on('close', () => {
    clearInterval(keepalive)
    clearTimeout(limit)
    release(client)
  })
}
