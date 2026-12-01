# API reference

The Realizable server exposes a small JSON API. In development the browser reaches it at `/api/...` (the Vite proxy strips `/api`). Talking to the server directly, drop the prefix: `http://localhost:3001/portfolio/...`.

Routes below are written as the browser sees them, with the `/api` prefix.

There is no sign-in. The server holds the Coingecko and Jupiter keys. Responses are sent with `cache-control: no-store`. Numbers in USD are plain numbers. An unknown value is `null`, never zero.

## Errors

Every error is JSON: `{ "error": "message" }`.

| Status | Meaning |
| --- | --- |
| 400 | Invalid address, token or body. |
| 404 | The data provider has nothing for this address or token. |
| 422 | The request is valid but cannot be done, for example planning a sale of a token with no pool. |
| 429 | Rate limited. The `retry-after` header says how many seconds to wait, when known. |
| 500 | The server is missing `COINGECKO_API_KEY`. |
| 502 | The data provider could not be reached or rejected the server key. |

## `GET /api/health`

Returns `{ "ok": true, "keyConfigured": true }`. Use it to check the server and key.

## `GET /api/portfolio/:address`

The largest holdings of a Solana address (up to 100, worth at least $1), analyzed for exit.

```bash
curl "http://localhost:5173/api/portfolio/<solana-address>"
```

Response:

| Field | Type | Notes |
| --- | --- | --- |
| `address` | string | The address analyzed. |
| `paperValueUsd` | number | Paper value of holdings that have a pool. |
| `realizableValueUsd` | number | Estimated value if each holding is sold in one go. |
| `gapUsd` | number | `paperValueUsd - realizableValueUsd`. |
| `noPoolValueUsd`, `noPoolCount` | number | Holdings with no tradable pool, left out of the totals above. |
| `holdingsCount`, `shownCount` | number | How many tokens the address holds, and how many are returned. |
| `limitPct` | number | The price impact limit used for safe size. Always 2 here. |
| `holdings` | array | See below. |
| `updatedAt` | string | ISO time of this analysis. |

Each holding:

| Field | Type | Notes |
| --- | --- | --- |
| `mint`, `symbol`, `name`, `logoUrl` | string | Native SOL uses the system address `1111...1111`. `logoUrl` can be `null`. |
| `balance` | number | Token amount. |
| `paperValueUsd` | number | Balance times price. |
| `realizableValueUsd` | number or null | `null` when there is no pool. |
| `safeSizeUsd` | number or null | Largest sale at the 2% limit, capped at the position size. |
| `depthUsd` | number or null | Token-side liquidity across all pools. |
| `change24hPct` | number or null | 24 hour price change. |
| `history` | number[] or null | About 7 days of prices, oldest first. Only the 10 largest holdings. |
| `tokenizedStock` | boolean | True for tokenized stocks. |
| `flags` | array | `low_liquidity`, `concentrated_holders`, `wash_volume`. |
| `checked` | boolean | True when holder and trading checks ran (the 10 largest). |
| `estimated` | boolean | Always true. |

## `GET /api/token/:mint`

Pools, depth and flags for one token, optionally priced for a specific sale.

Query: `sizeUsd` (optional, positive), `limitPct` (optional, 0 to 50, default 2).

| Field | Notes |
| --- | --- |
| `mint`, `name`, `symbol`, `decimals`, `imageUrl` | Token details. |
| `pools` | Array of `{ address, name, dex, liquidityUsd, volume24hUsd, uniqueTraders24h, washVolumeSuspected }`. `liquidityUsd` is the pool's total size, both sides. |
| `totalLiquidityUsd` | Token-side depth across all pools. This is what a sale pushes against. |
| `poolsTvlUsd` | Combined size of the listed pools, both sides. |
| `volume1hUsd`, `priceUsd` | Recent volume and price. |
| `topHolderSharePct`, `concentratedHolders`, `washVolumeSuspected` | Holder and trading checks. |
| `limitPct`, `safeSizeUsd` | The limit used, and the largest sale at that limit. |
| `sizeUsd`, `impactAtSizePct`, `realizableAtSizeUsd` | Present when `sizeUsd` was sent. |
| `estimated`, `updatedAt` | Always `true`, and the analysis time. |

## `POST /api/unwind`

A schedule of sales to USDC.

```bash
curl -X POST "http://localhost:5173/api/unwind" \
  -H "content-type: application/json" \
  -d '{ "mint": "<mint>", "sizeUsd": 500000, "maxImpactPct": 2 }'
```

Body: `mint`, `sizeUsd` (positive), `maxImpactPct` (0 to 50).

| Field | Notes |
| --- | --- |
| `chunks` | Array of `{ sizeUsd, expectedUsdc, impactPct, afterMinutes }`. One sale per hour. |
| `totalExpectedUsdc` | Sum of expected proceeds. |
| `remainingUsd`, `truncated` | Set when the plan hits the 48 sale cap before the position is gone. |
| `estimated` | Always `true`. Assumes depth recovers between sales. |

Returns 422 when the token has no pool.

## `GET /api/stream?mints=<mint>,<mint>`

A Server-Sent Events stream of live price and liquidity. Up to 5 valid addresses. Native SOL is sent as wrapped SOL.

```bash
curl -N "http://localhost:5173/api/stream?mints=<mint>,<mint>"
```

Events:

```
event: status
data: {"state":"connecting"}        // connecting | live | reconnecting | unavailable
                                    // the first status also has maxSeconds (600) and tokens

event: tick
data: {"mint":"...","priceUsd":1.05,"depthUsd":5132952,"at":1796142561116}

event: end
data: {"reason":"time_limit"}
```

`depthUsd` is the same token-side depth as elsewhere. Each session ends after 10 minutes. It needs a Coingecko plan that includes the WebSocket, and uses API credits per update.

## `GET /api/swap/order`

Builds an unsigned swap of a token to USDC for a wallet. This does not move funds.

Query: `mint`, `taker` (the wallet that will sign), `sizeUsd` (positive, up to 1,000,000,000).

| Field | Notes |
| --- | --- |
| `transaction` | Base64, unsigned. |
| `requestId` | Pass this to `/swap/execute`. |
| `router`, `transactionVersion` | Which router won the quote, and the transaction format. |
| `inputAmount`, `outputUsdc` | Tokens sold and USDC quoted. |
| `priceImpactPct`, `slippageBps`, `feeBps` | From Jupiter. Can be `null`. |
| `estimate` | Our own `{ impactPct, receiveUsd }` for the same sale. |
| `fetchedAt` | Millisecond time. Quotes go stale quickly, so the app treats them as good for about 30 seconds. |

## `POST /api/swap/execute`

Sends a transaction your wallet has signed.

Body: `{ "signedTransaction": "<base64>", "requestId": "<from order>" }`.

Returns `{ status: "Success" | "Failed", signature, code, error, receivedUsdc }`. Swap routes are limited to 20 requests a minute per client.

## `GET /api/example`

The data behind the landing page's live cards: `{ address, wallet, stock, updatedAt }`. `wallet` is a trimmed portfolio for a public address. `stock` is the largest tokenized stock on Solana, with price, chart, depth and safe size. Either can be `null` if its data is unavailable.

## Upstream calls

| Provider | Endpoint | Used for |
| --- | --- | --- |
| Coingecko | `/onchain/wallets/{address}/balances` | Holdings, value, depth |
| Coingecko | `/onchain/networks/solana/tokens/{address}` | Token-side depth |
| Coingecko | `/onchain/networks/solana/tokens/{address}/pools` | Pools, volume, traders |
| Coingecko | `/onchain/networks/solana/tokens/{address}/top_holders` | Holder share |
| Coingecko | `/onchain/networks/solana/tokens/{address}/info` | Name, symbol, decimals, logo |
| Coingecko | `/onchain/networks/solana/tokens/{address}/ohlcv/hour` | Chart fallback |
| Coingecko | `/coins/{id}/market_chart` | 7 day charts |
| Coingecko | `/coins/markets?category=tokenized-stock`, `/coins/{id}` | Tokenized stocks |
| Coingecko | `wss://stream.coingecko.com/v1` (OnchainSimpleTokenPrice) | Live watch |
| Jupiter | `/swap/v2/order`, `/swap/v2/execute` | Swaps |
