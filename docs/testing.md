# Testing

What is tested automatically, what to check by hand, and what is not covered.

## Automated

```bash
bun run check   # lint and typecheck
bun run test    # unit tests
```

`bun run check` must pass with zero errors before any change is done. It runs the linter (including type-aware rules) and the TypeScript check across `src`, `server`, `shared`, `scripts` and `tests`.

### Unit tests (`tests/`)

69 tests, run with Bun's test runner. They cover the pure logic that the product's numbers depend on.

| File | What it checks |
| --- | --- |
| `impact.test.ts` | The round trip cost (zero for nothing, about twice the impact for small trades, matches worked numbers), and the documented worked example, zero sales, that the safe size lands exactly on the limit, that selling more never returns more per dollar, that you never receive more than the pool holds, and limit clamping. |
| `analysis.test.ts` | The wash volume heuristic (flagged, broad trading, low turnover, empty pools) and holder concentration (LP accounts excluded, top ten only, 50% threshold). |
| `quotes.test.ts` | The four quote sizes rise from small to beyond the pool depth, and the comparison with our estimate reports the right gap in percentage points. |
| `txverify.test.ts` | Real unsigned swap transactions (a Jupiter router one and a JupiterZ one, in `tests/fixtures/orders.json`) parse and pass, the wallet's real USDC account is found inside them, and hand built transactions that approve a spender, transfer tokens, change an account owner, close an account into someone else or send too much SOL are blocked. Also base58 round trips and the curve check behind account derivation. |
| `treasury.test.ts` | Combining wallets: a token in two wallets is one position and sells for less together than the wallets add up to, tokens without a pool stay out of totals, flags are recomputed, hidden holdings are counted, and spreadsheet cells that start with `=`, `+`, `-` or `@` are defused. |
| `scheduleverify.test.ts` | Two real deposit transactions from Jupiter's scheduling service pass, with the destination tied to the vault through the seed derivation. A changed amount, token, destination, vault or signer is blocked, and hand built deposits and withdrawals with an approval, an ownership change, a burn, an unchecked transfer, a stranger's program or a refund to the wrong account are refused or flagged. |
| `live.test.ts` | Alerts fire once per level (10%, 25%, 50%) and re-arm after recovery, empty readings are ignored, live re-pricing rebuilds totals and low-liquidity flags, native SOL maps to wrapped SOL, and the watch list picks only holdings with a pool. |

`tests/bun-test.d.ts` is a small typing for Bun's test functions. Bun's own global types clash with the app's fetch typing, so they are not installed.

## Manual smoke tests

Run these with both processes running. Replace the address with any Solana address.

```bash
curl localhost:3001/health
curl localhost:5173/api/portfolio/<address>
curl "localhost:5173/api/token/<mint>?sizeUsd=10000"
curl -X POST localhost:5173/api/unwind -H 'content-type: application/json' \
  -d '{"mint":"<mint>","sizeUsd":500000,"maxImpactPct":2}'
curl -N "localhost:5173/api/stream?mints=<mint>"      # stop with Ctrl+C
curl localhost:5173/api/example
curl "localhost:5173/api/swap/order?mint=<mint>&taker=<address>&sizeUsd=50"   # builds an unsigned order only
```

Expected failures:
- `curl localhost:5173/api/portfolio/abc` returns `400` "Not a valid Solana address."
- `/api/stream?mints=bad` returns `400`.
- `/api/swap/execute` with a short fake body returns `400`.

Building an order with `/swap/order` does not move funds, because nothing is signed.

## Manual UI checklist

**Landing**
- Live example cards load, or the section hides when the server is down.
- Every nav link and footer link works from the landing page and from the docs pages.
- The API tabs switch with the arrow keys.
- FAQ items open and close.

**Wallet page (`/app/wallet/:address`)**
- Skeleton shows while loading. Results show summary and holdings.
- Table sorts by Paper, Realizable, Gap and Safe size. Rows with no value stay last.
- A token with no pool shows "No tradable pool", not zero.
- Stop the server and reload: "Couldn't reach the server" with a working retry.
- Phones: cards replace the table, the tab bar shows, and the summary bar slides in after the main summary scrolls away.

**Token page**
- The slider and the amount box stay in sync. The curve marker and the numbers move together.
- Changing the limit changes the safe size.
- The URL updates with `size` and `limit`.
- The unwind plan shows a stale notice after you change the size or limit.

**Live watch**
- "Watch live" shows Connecting, then Live. Values update.
- Stop works. After 10 minutes it pauses and offers Resume.
- With the server stopped, the status shows Unavailable.

**Sell flow (real funds, so be careful)**
- Test only with a very small amount on a wallet you control.
- No wallet installed: the sheet explains how to get one.
- Declining in the wallet leaves the sheet usable and sends nothing.
- A quote past 30 seconds shows "Quote expired".
- A success shows the USDC received and a Solscan link that opens the real transaction.
- There is no testnet path. Solana's test network has no meaningful liquidity for these tokens.

## Accessibility checks

- Tab through every page. Focus must always be visible, and the skip link must appear first.
- Sheets move focus in when they open, restore it when they close, and close with Escape except while a transaction is in flight. Focus is not fully trapped inside a sheet yet, so check this when you change them.
- Direction is shown with arrows and text as well as color.
- Turn on reduced motion in your system settings and confirm animations stop.
- All tap targets are at least 44 pixels on phones.

## What is not covered

- No automated browser or end-to-end tests.
- Server routes and upstream calls are not unit tested. They are checked with the smoke tests above.
- The swap flow cannot be tested automatically without a funded wallet.
- Quote and execute behavior depends on Jupiter and can change.

## Adding tests

Put pure logic in `shared/` or a function that takes plain values, then test it in `tests/<name>.test.ts`. Keep tests free of network calls. See [feature_development.md](./feature_development.md).
