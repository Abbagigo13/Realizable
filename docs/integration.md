# Integration

How Realizable connects to the outside world, and what to know before changing any of it.

## Coingecko API

Base URL `https://pro-api.coingecko.com/api/v3`, header `x-cg-pro-api-key`. All calls go through `server/coingecko.ts`.

**Plan needs**
- Wallet balances are Analyst plan and above.
- The WebSocket needs a paid plan. It charges credits for each message it sends, which is why the live watch is opt-in and time limited.
- Webhooks are not part of hackathon access, and the app does not use them.

**Facts that matter**
- `total_reserve_in_usd` counts only the requested token's side across all its pools, not both sides of each pair. The whole price impact model rests on this, so do not halve it.
- A pool's `reserve_in_usd` is the pool's total size, both sides. Do not mix the two.
- Numbers arrive as strings. Use `num()` from `server/coingecko.ts`.
- `balance`, `price_usd` and `value_usd` can be `null` when a token has no price. Rows without value are skipped.
- Every request counts toward the rate limit, including errors. A `429` is passed to the browser with `retry-after`.
- Only networks of one virtual machine family can be mixed in one balances call. The app calls it for `solana` only.
- The token OHLCV endpoint picks the token's top pool, which can be an odd pair (SOL once returned a SOL/XMR pool with almost no history). That is why charts prefer the coin price history when a coin id is known.

**Live stream protocol**
- Connect to `wss://stream.coingecko.com/v1?x_cg_pro_api_key=...`.
- After `welcome`, subscribe to channel `OnchainSimpleTokenPrice`, then send `set_tokens` with `solana:<address>` entries.
- Ticks carry `p` (price), `tr` (total token-side reserve), `pa` (top pool) and `t` (time).
- The connection allows 10 sockets on the Analyst plan, and the app opens one.

## Jupiter Swap API V2

Base URL `https://api.jup.ag/swap/v2`. Keyless use is allowed at a low rate. A free key from the Jupiter developer portal raises it. Set `JUPITER_API_KEY` to use one.

Flow: `GET /order` (needs `inputMint`, `outputMint`, `amount`, `taker`) returns an unsigned base64 transaction and a `requestId`. The wallet signs it. `POST /execute` with `signedTransaction` and `requestId` lands it.

Quote-only calls (`GET /order` without `taker`) power the quote check. They return the price impact and output amount without building a transaction. The server queues them and spaces them out to stay under the key-free rate limit.

Things to know:
- Quotes go stale fast. Jupiter asks that transactions be signed soon after the order is built, and the app refuses to sign a quote older than 30 seconds.
- Routing may include Jupiter's meta-aggregator fee, shown in the quote as `feeBps`.
- The order may be gasless or sponsored in some routes. The app does not rely on who pays fees.
- Only the unsigned order and the signed result pass through the server. It never sees a key.

## Tokenized stocks and search

- `/coins/markets?category=tokenized-stock` lists every tokenized stock coin. Holdings are tagged by matching their Coingecko coin id against it.
- `/rwas/list` lists real world assets. `/rwas/{id}?tokens=true&tokenized_market_data=true` returns, for one company, every issuer's token with its per chain addresses and an aggregate tokenized price. A token is matched to its company by symbol prefix and then confirmed by finding its coin id in the company's token list, so a wrong guess never sticks.
- `/onchain/networks/solana/tokens/{address}` gives the token-side reserve, price and volume of each issuer's Solana token.
- `/onchain/search/pools?network=solana&include=base_token,quote_token` powers token search.
- Not available: the underlying stock's exchange price. Coingecko's RWA data describes the tokenized market only.

## Jupiter Trigger V2 (scheduled sales)

Scheduled sales use Jupiter's DCA orders: `POST /trigger/v2/auth/challenge` and `/verify` (sign in with your wallet), `GET /vault` (or `/vault/register`), `POST /deposit/craft` with `orderType: dca`, then `POST /orders/dca` with the signed deposit. Tracking is `GET /orders/history/dca`, and cancelling is the two step `cancel` then `confirm-cancel`.

Things that shaped the build:
- The vault is a custodial account run by Jupiter's provider. Tokens sit there until each round sells.
- Rounds are equal. The app sets the number of rounds to the plan's number of sales and the total to the plan's total, so each round is at most the plan's step size.
- There is no slippage setting. Jupiter's keeper chooses it per round. The only protection offered is a price floor, which the app exposes as an optional minimum price on the token being sold.
- Each round must be worth at least about $10 and a wallet can have at most 10 active orders. Jupiter returns the exact message when a limit is hit and the app shows it.
- Native SOL is not scheduled. Its deposit builds a different transaction that the app does not check.
- The calls worked without an API key in testing. A key can raise the rate limit, so `JUPITER_API_KEY` is still read when it is set.
- The sign-in message and the deposit transaction came from real responses and are kept in `tests/fixtures/`.

## USDC on Solana

Swaps always end in Circle's native USDC on Solana mainnet, mint `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`, 6 decimals. The mint comes from Circle's USDC address page, not from memory. The Arc Studio chain registry has no Solana entry, so the value is defined in `server/swap.ts` and `src/lib/swap.ts`, with a comment naming the source.

Realizable is not an Arc or EVM app. Arc and USDC appear in one place: USDC is the currency every exit lands in.

## Wallet Standard

`src/lib/wallet.tsx` finds wallets through `@wallet-standard/app`, which Phantom, Solflare, Backpack and other Solana wallets implement. The app asks for two things only: `standard:connect` and `solana:signTransaction` on `solana:mainnet`.

- Wallet extensions may not load inside embedded previews. Test the sell flow in a normal tab.
- Mobile wallets through WalletConnect are not supported.
- If a wallet cannot sign version 1 transactions, the app does not request them. It uses the default transaction format.

## Adding or changing an integration

1. Put all calls to the provider in one server file, behind one function, with a cache lifetime.
2. Map provider errors to `UpstreamError` or `SwapError` so the browser sees a clear status.
3. Never forward provider keys to the browser or log them.
4. Add the provider to `docs/api.md` (upstream table) and the landing page API section.
5. Add tests for any pure logic you add, and a smoke test with `curl`. See [testing.md](./testing.md).
