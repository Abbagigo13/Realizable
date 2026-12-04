# Architecture

## The idea in one paragraph

Wallets and trackers show `balance x price`. For small tokens that number can be far from what a sale would return, because selling moves the price against you. Realizable reads how much of each token sits in its pools and estimates the real exit value, the largest safe sale, and a schedule for selling a big position in pieces.

## System overview

```
 Browser (React)                 Realizable server (Bun)                External services
 ----------------                ------------------------               -----------------
 Landing, docs                   /portfolio/:address  ----------------> Coingecko REST
 Wallet page, token page         /token/:mint         ----------------> Coingecko REST
 Live watch (EventSource) <----- /stream (SSE)  <-------------------->  Coingecko WebSocket
 Swap sheet                      /swap/order          ----------------> Jupiter Swap API
   |                             /swap/execute        ----------------> Jupiter Swap API
   |  signs in your wallet       /unwind, /example
   v
 Wallet extension (Wallet Standard)
```

- The browser never sees an API key. It only talks to the Realizable server, through a same-origin `/api` path.
- The server holds the keys, caches upstream answers, does the calculations, and relays one shared live stream.
- Signing happens only in the user's own wallet extension. The server never receives a private key.

## Layers

| Layer | Where | Role |
| --- | --- | --- |
| Pages | `src/pages/` | Landing, docs, address entry, wallet, token. |
| Components | `src/components/` | `landing/`, `app/`, `charts/` and `ui/` pieces. |
| Hooks | `src/hooks/` | Data fetching and the swap and live state machines. |
| Libraries | `src/lib/` | API client, formatting, live re-pricing, wallet access. |
| Shared math | `shared/impact.ts` | The price impact formulas, used by both browser and server. |
| Server | `server/` | Routes, Coingecko client, analysis, swaps, stream. |
| Content | `src/content/docs.tsx` | The in-app documentation pages. |

## The core model

Let `D` be the value (in USD) of the token itself sitting in all of its pools, and `S` the value being sold.

```
price impact   = S / (D + S)
you receive    = D x S / (D + S)
safe size at p = D x p / (1 - p)
```

`D` is Coingecko's `total_reserve_in_usd`, which counts only the token's side of each pair, not both sides. Treat it as the amount of token a sale pushes against. Splitting a sale across pools in proportion to depth behaves like one pool with the summed depth.

Both the server and the browser import the same functions, so a slider in the app always agrees with the API.

## Data flows

**Portfolio (`/portfolio/:address`)**
1. One Coingecko call returns the 100 largest holdings of the address worth at least $1, with price, value, 24 hour change, coin id and total token-side liquidity.
2. Each holding gets realizable value, safe size at 2% and a low-liquidity flag from the formulas above. A holding with no pool is marked unavailable, never zero.
3. For the 10 largest priced holdings, the server also fetches pools, holders and token info (holder concentration, wash check, logo) and a 7 day price chart.
4. Tokenized stocks are marked by matching coin ids against Coingecko's tokenized-stock category.

**Token (`/token/:mint`)**: pools, token-side liquidity, price, holder share and flags. The browser then runs the slider and curve locally with the shared math, so dragging never calls the server.

**Unwind (`/unwind`)**: each sale is the smaller of the safe size at your limit and a tenth of the last hour of volume. Sales are one hour apart, up to 48.

**Live watch (`/stream`)**: the server opens one shared Coingecko WebSocket and subscribes to the tokens browsers ask for. Updates are relayed as Server-Sent Events. The browser re-prices the page from each update and raises alerts when liquidity falls from its session peak.

**Swap**: the server asks Jupiter for an unsigned order. The browser reads the transaction and runs the safety checks, and only then asks the wallet to sign. It posts the signed transaction back, and the server forwards it to Jupiter, which sends it to Solana.

**Quote check (`/quote`)**: the browser asks for four sale sizes one after another. The server queues the Jupiter quote calls with a gap between them and the browser draws each answer over the estimate curve as it arrives.

**Treasury**: the browser loads each saved wallet through the normal portfolio route, then merges them. A token held in several wallets becomes one position, and its realizable value is worked out on the combined size, because it all sells into the same pools. The list of wallets lives in local storage as public addresses.

**Scheduled sale (`/schedule/*`)**: you sign a message to sign in, the server relays the calls to Jupiter, the browser reads the deposit transaction and refuses anything unexpected, and your wallet signs the deposit. Jupiter's keeper then sells one round at a time. See [security.md](./security.md) for the custody difference.

**Search (`/search`)** and **stock comparison (`/stock/:mint`)**: read-only lookups on Coingecko data, cached for a minute and a few minutes. The comparison matches a tokenized stock to its company and lists every issuer's Solana token.

## Caching

All in memory, keyed by the upstream path. Identical requests that arrive together share one upstream call.

| Data | Lifetime |
| --- | --- |
| Wallet balances | 1 minute |
| Token pools, token data | 5 minutes |
| Top holders | 10 minutes |
| Seven day charts | 10 minutes |
| Token info (name, logo) | 1 hour |
| Tokenized stock list, featured stock | 1 hour |

Upstream calls are limited to four at a time.

## Design decisions

- **Server proxy for keys.** Coingecko has no browser-safe key, and its server limits are per key.
- **No fabricated numbers.** Missing data shows as unavailable. Estimates carry an "Estimated" mark.
- **Opt-in live data.** The WebSocket charges credits per update, so it is off by default, capped at 5 tokens and ends after 10 minutes.
- **Wallet Standard, not a wallet SDK.** The app only needs to connect and sign, which the standard covers without a heavy dependency.
- **Server does not sign or decide.** It builds orders and relays signed transactions, so a bug in the server cannot spend a user's funds without a wallet approval.
- **One shared math module.** Prevents the slider and API from drifting apart.

## Known limits

- Single process. The cache, rate limits and the shared stream live in memory.
- Constant-product maths is rough for concentrated-liquidity pools, and ignores fees.
- Only the 100 largest holdings of an address are analyzed, and only the top 10 get holder, trading and chart checks.
- Redeemable tokens (stablecoins, staked SOL) can often be redeemed outside pools, which the estimate does not model.
