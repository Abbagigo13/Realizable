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

Things to know:
- Quotes go stale fast. Jupiter asks that transactions be signed soon after the order is built, and the app refuses to sign a quote older than 30 seconds.
- Routing may include Jupiter's meta-aggregator fee, shown in the quote as `feeBps`.
- The order may be gasless or sponsored in some routes. The app does not rely on who pays fees.
- Only the unsigned order and the signed result pass through the server. It never sees a key.

## USDC on Solana

Swaps always end in Circle's native USDC on Solana mainnet, mint `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`, 6 decimals. The mint comes from Circle's USDC address page, not from memory. The Arc Studio chain registry has no Solana entry, so the value is defined once in `server/swap.ts`.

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
