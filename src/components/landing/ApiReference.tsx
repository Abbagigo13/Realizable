import { useState } from 'react'
import { Section } from '@/components/landing/Section'
import { CodeBlock } from '@/components/ui/CodeBlock'
import { Tag } from '@/components/ui/Tag'
import { Reveal } from '@/components/ui/Reveal'
import { cn } from '@/lib/cn'

interface Endpoint {
  id: string
  method: 'GET' | 'POST'
  path: string
  summary: string
  request: string
  response: string
}

// Response bodies show field types, not values, so nothing here reads as real data.
const ENDPOINTS: Endpoint[] = [
  {
    id: 'portfolio',
    method: 'GET',
    path: '/api/portfolio/:address',
    summary: 'The largest holdings of a Solana address, each with paper value, realizable value, safe size and risk flags, plus totals.',
    request: `curl "$APP_URL/api/portfolio/<solana-address>"`,
    response: `{
  "address": "string",
  "paperValueUsd": "number",
  "realizableValueUsd": "number",
  "gapUsd": "number",
  "noPoolValueUsd": "number",
  "noPoolCount": "number",
  "holdingsCount": "number",
  "shownCount": "number",
  "limitPct": "number",
  "holdings": [
    {
      "mint": "string",
      "symbol": "string",
      "balance": "number",
      "paperValueUsd": "number",
      "realizableValueUsd": "number | null",
      "safeSizeUsd": "number | null",
      "change24hPct": "number | null",
      "history": "number[] | null, 7 day prices",
      "tokenizedStock": "boolean",
      "flags": ["low_liquidity" | "concentrated_holders" | "wash_volume"],
      "checked": "boolean",
      "estimated": true
    }
  ],
  "updatedAt": "ISO 8601 string"
}`,
  },
  {
    id: 'token',
    method: 'GET',
    path: '/api/token/:mint',
    summary: 'Pools, liquidity and holder concentration for one token. Pass sizeUsd to price a specific sale, and limitPct to change the impact limit.',
    request: `curl "$APP_URL/api/token/<mint>?sizeUsd=<number>&limitPct=<number>"`,
    response: `{
  "mint": "string",
  "pools": [
    {
      "address": "string",
      "name": "string",
      "dex": "string",
      "liquidityUsd": "number",
      "volume24hUsd": "number",
      "uniqueTraders24h": "number",
      "washVolumeSuspected": "boolean"
    }
  ],
  "totalLiquidityUsd": "number",
  "poolsTvlUsd": "number",
  "priceUsd": "number | null",
  "topHolderSharePct": "number | null",
  "concentratedHolders": "boolean",
  "washVolumeSuspected": "boolean",
  "impactAtSizePct": "number | null",
  "realizableAtSizeUsd": "number | null",
  "safeSizeUsd": "number | null",
  "estimated": true
}`,
  },
  {
    id: 'unwind',
    method: 'POST',
    path: '/api/unwind',
    summary: 'A schedule of smaller sales to USDC. Each sale stays under your impact limit and under a tenth of recent hourly volume.',
    request: `curl -X POST "$APP_URL/api/unwind" \\
  -H "content-type: application/json" \\
  -d '{ "mint": "<mint>", "sizeUsd": <number>, "maxImpactPct": <number> }'`,
    response: `{
  "chunks": [
    {
      "sizeUsd": "number",
      "expectedUsdc": "number",
      "impactPct": "number",
      "afterMinutes": "number"
    }
  ],
  "totalExpectedUsdc": "number",
  "remainingUsd": "number",
  "truncated": "boolean",
  "estimated": true
}`,
  },
  {
    id: 'swap-order',
    method: 'GET',
    path: '/api/swap/order',
    summary: 'Builds an unsigned swap of a token to USDC for a connected wallet. Nothing moves until that wallet signs and the transaction is sent.',
    request: `curl "$APP_URL/api/swap/order?mint=<mint>&taker=<wallet>&sizeUsd=<number>"`,
    response: `{
  "transaction": "base64, unsigned",
  "requestId": "string",
  "router": "string",
  "inputAmount": "number",
  "outputUsdc": "number",
  "priceImpactPct": "number | null",
  "slippageBps": "number | null",
  "feeBps": "number | null",
  "estimate": { "impactPct": "number | null", "receiveUsd": "number | null" },
  "fetchedAt": "unix milliseconds"
}`,
  },
  {
    id: 'swap-execute',
    method: 'POST',
    path: '/api/swap/execute',
    summary: 'Sends a transaction your wallet has already signed. The server cannot sign or change it.',
    request: `curl -X POST "$APP_URL/api/swap/execute" \\
  -H "content-type: application/json" \\
  -d '{ "signedTransaction": "<base64>", "requestId": "<requestId>" }'`,
    response: `{
  "status": "Success | Failed",
  "signature": "string | null",
  "receivedUsdc": "number | null",
  "error": "string | null"
}`,
  },
  {
    id: 'stream',
    method: 'GET',
    path: '/api/stream?mints=',
    summary: 'A Server-Sent Events stream of live price and liquidity for up to five tokens. Opt-in, and it ends after ten minutes to save API credits.',
    request: `curl -N "$APP_URL/api/stream?mints=<mint>,<mint>"`,
    response: `event: status
data: { "state": "connecting | live | reconnecting | unavailable" }

event: tick
data: {
  "mint": "string",
  "priceUsd": "number | null",
  "depthUsd": "number | null",
  "at": "unix milliseconds"
}

event: end
data: { "reason": "time_limit" }`,
  },
  {
    id: 'quote',
    method: 'GET',
    path: '/api/quote?mint=&sizeUsd=',
    summary: 'A real route quote for selling one size of a token into USDC. No wallet needed. Spaced out to respect Jupiter limits.',
    request: `curl "$APP_URL/api/quote?mint=<mint>&sizeUsd=<number>"`,
    response: `{
  "mint": "string",
  "sizeUsd": "number",
  "outputUsdc": "number",
  "priceImpactPct": "number | null",
  "router": "string | null",
  "feeBps": "number | null"
}`,
  },
  {
    id: 'search',
    method: 'GET',
    path: '/api/search?q=',
    summary: 'Find Solana tokens by name or symbol, most liquid first.',
    request: `curl "$APP_URL/api/search?q=<text>"`,
    response: `{
  "query": "string",
  "results": [
    {
      "mint": "string",
      "symbol": "string",
      "name": "string",
      "priceUsd": "number | null",
      "liquidityUsd": "number",
      "volume24hUsd": "number"
    }
  ]
}`,
  },
  {
    id: 'stock',
    method: 'GET',
    path: '/api/stock/:mint',
    summary: 'For a tokenized stock, the same company\'s tokens from other issuers on Solana, with price against the aggregate and exit depth.',
    request: `curl "$APP_URL/api/stock/<mint>"`,
    response: `{
  "assetName": "string",
  "aggregatePriceUsd": "number | null",
  "rows": [
    {
      "mint": "string",
      "issuer": "string | null",
      "priceUsd": "number | null",
      "premiumPct": "number | null",
      "depthUsd": "number",
      "safeSizeUsd": "number",
      "current": "boolean"
    }
  ]
}`,
  },
]

const UPSTREAM = [
  { path: '/onchain/wallets/{address}/balances', use: 'Holdings, paper value and total liquidity per token' },
  { path: '/onchain/networks/solana/tokens/{address}', use: 'Total token-side liquidity across all pools' },
  { path: '/onchain/networks/solana/tokens/{address}/pools', use: 'Pool size, volume and traders for the wash check' },
  { path: '/onchain/networks/solana/tokens/{address}/top_holders', use: 'Holder concentration' },
  { path: '/onchain/networks/solana/tokens/{address}/info', use: 'Token name, symbol and logo' },
  { path: '/coins/{id}/market_chart', use: 'Seven day trend lines' },
  { path: '/coins/markets?category=tokenized-stock', use: 'Marking tokenized stocks' },
  { path: 'wss://stream.coingecko.com/v1 (OnchainSimpleTokenPrice)', use: 'Live price and liquidity for the live watch' },
  { path: '/onchain/search/pools', use: 'Token search by name' },
  { path: '/rwas/list and /rwas/{id}?tokens=true', use: 'Matching a tokenized stock to its company and its other issuers' },
  { path: 'Jupiter Trigger V2: /auth, /vault, /deposit/craft, /orders/dca', use: 'Scheduled sales and cancellations (not a Coingecko endpoint)' },
  { path: 'Jupiter Swap API V2: GET /order and POST /execute', use: 'Quote, build and send the swap to USDC (not a Coingecko endpoint)' },
]

export function ApiReference() {
  const [activeId, setActiveId] = useState(ENDPOINTS[0].id)
  const active = ENDPOINTS.find((e) => e.id === activeId) ?? ENDPOINTS[0]

  return (
    <Section
      id="api"
      label="API reference"
      title="A small, honest API."
      intro="Realizable exposes nine routes, plus a small set under /api/schedule for scheduled sales (listed in the repository docs). They need no key from you. The Coingecko key is held on the server. The wallet balances endpoint needs an Analyst plan or higher."
    >
      <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
        <div
          role="tablist"
          aria-label="Endpoints"
          onKeyDown={(event) => {
            const index = ENDPOINTS.findIndex((e) => e.id === activeId)
            const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
            if (step === 0) return
            event.preventDefault()
            const next = ENDPOINTS[(index + step + ENDPOINTS.length) % ENDPOINTS.length]
            setActiveId(next.id)
            document.getElementById(`tab-${next.id}`)?.focus()
          }}
          className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
          {ENDPOINTS.map((endpoint) => (
            <button
              key={endpoint.id}
              id={`tab-${endpoint.id}`}
              role="tab"
              tabIndex={endpoint.id === activeId ? 0 : -1}
              aria-controls="endpoint-panel"
              type="button"
              aria-selected={endpoint.id === activeId}
              onClick={() => setActiveId(endpoint.id)}
              className={cn(
                'min-h-[56px] shrink-0 rounded-xl border px-4 py-3 text-left transition-colors',
                endpoint.id === activeId ? 'border-violet/60 bg-violet/[0.08]' : 'border-hairline hover:border-white/20',
              )}
            >
              <span className="flex items-center gap-2">
                <Tag tone={endpoint.method === 'GET' ? 'success' : 'violet'}>{endpoint.method}</Tag>
              </span>
              <span className="mono mt-2 block whitespace-nowrap text-[12.5px] text-ink">{endpoint.path}</span>
            </button>
          ))}
        </div>

        <Reveal>
          <div role="tabpanel" id="endpoint-panel" aria-labelledby={`tab-${active.id}`} className="space-y-5">
            <p className="max-w-[56ch] text-[15px] leading-relaxed text-muted">{active.summary}</p>
            <p className="label">Request</p>
            <CodeBlock code={active.request} language="bash" />
            <p className="label">Response, field types</p>
            <CodeBlock code={active.response} language="json" />
          </div>
        </Reveal>
      </div>

      <Reveal className="mt-14">
        <h3 className="text-xl font-medium text-ink">Coingecko endpoints used</h3>
        <p className="mt-2 text-[14px] text-muted">Base URL https://pro-api.coingecko.com/api/v3, sent with the x-cg-pro-api-key header from the server only.</p>
        <div className="mt-5 overflow-x-auto rounded-xl border border-hairline">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-raised">
              <tr>
                <th scope="col" className="label px-4 py-3 font-medium">Endpoint</th>
                <th scope="col" className="label px-4 py-3 font-medium">Powers</th>
              </tr>
            </thead>
            <tbody>
              {UPSTREAM.map((row) => (
                <tr key={row.path} className="border-t border-hairline">
                  <td className="mono px-4 py-3 text-[12.5px] text-ink">{row.path}</td>
                  <td className="px-4 py-3 text-muted">{row.use}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Reveal>
    </Section>
  )
}
