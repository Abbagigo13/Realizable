# Implementation

A tour of the code, file by file, with the numbers and rules that matter.

## Repository layout

```
server/            API server (Bun, plain node:http)
shared/impact.ts   price impact maths used by server and browser
src/
  pages/           Landing, Docs, AppHome, Wallet, Token
  components/
    landing/       sections of the landing page
    app/           dashboard pieces (holdings, swap sheet, planner, live bar)
    charts/        Sparkline, ImpactCurve, GapLadder
    ui/            Button, Tag, Sheet, Accordion, Skeleton, TokenLogo, Change
  hooks/           usePortfolio, useTokenReport, useUnwindPlan, useLiveWatch, useSwapFlow
  lib/             api, format, live, wallet, swap, solana, types
  content/docs.tsx in-app documentation pages
tests/             unit tests (bun test)
docs/              project documentation (this folder)
```

## Server

### `coingecko.ts`
The only code that talks to Coingecko. `cg(path, ttl)` adds the `x-cg-pro-api-key` header, caches by path, de-duplicates identical in-flight calls and allows at most four calls at once. A `429` becomes an `UpstreamError` that keeps `retry-after`. `num()` turns Coingecko's string numbers into numbers or `null`.

### `portfolio.ts`
`getPortfolio(address)`:
- Fetches `/onchain/wallets/{address}/balances?networks=solana&sort=value_usd_desc&per_page=100&value_usd_min=1`.
- For each row: `paper = value_usd`, `depth = total_reserve_in_usd`. Realizable value, safe size at 2% and the low-liquidity flag come from `shared/impact.ts`. No pool means `realizableValueUsd` and `safeSizeUsd` are `null`.
- Marks tokenized stocks with `getStockCoinIds()`.
- Runs `getTokenDepth` for the 10 largest priced holdings (except native SOL) to add the concentrated-holders and wash-volume flags and a logo. It also fetches a 7 day chart for the same 10 holdings, and a logo for any that still lack one.
- Totals: paper value, realizable value and the gap cover only holdings with a pool. Value in tokens with no pool is reported separately as `noPoolValueUsd`.

### `token.ts`
`getTokenDepth(mint)` calls four endpoints in parallel: token pools, top holders, token info and token data. It returns:
- `totalLiquidityUsd`: the token-side depth from token data, falling back to half of the pools' combined size.
- `poolsTvlUsd`: both sides of the listed pools, shown in the pools table.
- the price from the deepest pool (using the right side of the pair), holder share, and the flags.

`getTokenReport(mint, sizeUsd, limitPct)` adds the impact, realizable amount and safe size for a given sale. `getTokenImage` fetches only the logo.

### `analysis.ts`
Re-exports the shared formulas and holds the heuristics.

| Rule | Value |
| --- | --- |
| Default price impact limit | 2% |
| Low liquidity flag | Selling the whole holding costs 10% or more |
| Concentrated holders | The 10 largest non-LP holders hold 50% or more |
| Wash volume suspected | On the deepest pool, 30 or more trades per trading wallet over 24 hours, and 24 hour volume of 3 times the pool size or more |

### `unwind.ts`
Each sale is `min(safe size at your limit, 10% of the last hour's volume)`, one sale per hour, up to 48 sales. If the position does not fit, the plan reports `truncated: true` and the `remainingUsd`. Throws `PlanError` when a token has no pool.

### `stream.ts`
One shared WebSocket to `wss://stream.coingecko.com/v1`, channel `OnchainSimpleTokenPrice`, started when the first browser asks and closed 30 seconds after the last leaves. Subscriptions are reference counted per token. Reconnects use exponential backoff from 1 to 30 seconds. Each browser gets Server-Sent Events: `status`, `tick` and `end`. Limits: 5 tokens per browser, 10 minutes per session, keepalive every 15 seconds.

### `swap.ts`
- `buildOrder(mint, taker, sizeUsd)`: converts the dollar size into a raw token amount using the token's price and decimals, asks Jupiter `GET /swap/v2/order` for a swap to USDC, and returns the unsigned transaction with the quote, plus our own impact estimate for comparison. Native SOL is treated as wrapped SOL.
- `executeOrder(signedTransaction, requestId)`: forwards to Jupiter `POST /swap/v2/execute`.
- The USDC mint on Solana comes from Circle's published USDC address list.

### `stocks.ts`, `history.ts`, `example.ts`
- `getStockCoinIds()` pages through Coingecko's `tokenized-stock` category (cached an hour).
- `getFeaturedStock()` picks the largest tokenized stock that has a Solana address.
- `getSparkline()` uses the coin's 7 day price chart when a coin id exists, because it follows the market price. Otherwise it falls back to the token's pool chart.
- `example.ts` builds the landing page's two live example cards from a public address and the featured stock.

### `index.ts`
Routing, validation and error mapping. Addresses are checked with a base58 pattern. Request bodies are capped at 12,000 bytes. Swap routes are limited to 20 requests per minute per client. Errors map to clear statuses: `429` keeps `retry-after`, upstream `400` and `404` become `404`, key problems become `502`.

## Frontend

### Pages
- `Landing.tsx` composes the sections in `components/landing/`.
- `Wallet.tsx` shows the summary, holdings, live watch bar and alerts. It stores the last address in local storage (public data) for the tab bar.
- `Token.tsx` shows the summary, size slider and curve, unwind planner and pools. The sale size and limit are written to the URL query with `history.replaceState`, so views are shareable.
- `Docs.tsx` renders `src/content/docs.tsx` with a side menu on desktop and a dropdown on phones.

### State machines
- `useSwapFlow` moves through `idle`, `quoting`, `ready`, `signing`, `sending`, `success` and `error`. Every change follows a real event, never a timer. A quote older than 30 seconds is refused before signing.
- `useLiveWatch` opens an `EventSource`, keeps the latest tick per token and runs the alert check on each tick.

### `lib/live.ts`
- `applyTicks(portfolio, ticks)` re-prices holdings from live prices and liquidity and rebuilds the totals.
- `checkLiquidity` keeps each token's highest liquidity in the session and alerts when it first falls 10%, 25% or 50% below that peak. It re-arms when liquidity recovers to within 5%.

### `lib/wallet.tsx`
Uses the Wallet Standard. It lists wallets that support Solana mainnet and `solana:signTransaction`, connects, follows account changes, and signs raw transaction bytes. There is no private key handling anywhere.

### Responsive design
- Desktop uses a table; phones get cards with the same data.
- A bottom tab bar (Analyze, Holdings, Docs) appears on phones in the app and docs areas.
- A slim summary bar slides under the header on phones when the main summary scrolls out of view.
- Charts redraw at their real pixel width so text stays readable.

### Design system
Tokens live in `src/index.css` (`--bg`, `--violet`, `--ember` and so on) and are mapped in `tailwind.config.js`. Type is Instrument Serif for display, DM Sans for text and JetBrains Mono for labels and numbers. Violet is the brand. Orange is reserved for "the gap". Green and red are only for direction. See [frontend-plan.md](./frontend-plan.md) for the original design plan.

## Conventions

- Missing data is `null` and shows as "Unavailable", never as zero.
- Anything derived from pool maths is labeled "Estimated".
- Every screen that shows Coingecko data says "Data by Coingecko API".
- Charts use one accent plus green and red for direction. No decorative gradients.
- Keep files small. Split any file past about 300 lines.
