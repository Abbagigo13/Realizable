# Notes for AI agents and new contributors

Read this before changing code. It is the short version of the rules that keep the product honest.

## What this project is

Realizable shows what a Solana wallet's tokens could really be sold for, using pool liquidity from Coingecko API, and can help sell them to USDC through the user's own wallet. It is an entry to the Long Tail hackathon, Trading & Financial Markets track. It is not an EVM or Arc contract project and has no smart contracts of its own.

## Facts you must not get wrong

1. **Depth is token-side.** Coingecko's `total_reserve_in_usd` counts only the token's side of its pools. The formulas use it as is: `impact = S / (D + S)`. Never halve it, and never swap it for a pool's `reserve_in_usd`, which counts both sides.
2. **Unknown is `null`.** A token with no pool has `realizableValueUsd: null`, shown as "Unavailable". It is never zero, and it stays out of the totals.
3. **Numbers are estimates.** They carry an "Estimated" label, ignore fees, and treat every pool as constant-product.
4. **The math lives in `shared/impact.ts`.** The server and the browser import it. Do not copy it.
5. **Keys stay on the server.** `COINGECKO_API_KEY` and `JUPITER_API_KEY` are read from `process.env` in `server/`. Never prefix them with `VITE_`, print them, or put them in a URL.
6. **The server never signs.** It builds unsigned swap orders and forwards signed ones. Private keys and seed phrases must never enter the code, the logs or a chat.
7. **Swaps are mainnet and real money.** Do not run, script or test a swap with funds. Do not point the sell flow at anything but what the user explicitly approves. Read [security.md](./security.md).
8. **Live data costs credits.** The WebSocket charges per message. Keep it opt-in, capped at 5 tokens and 10 minutes.
9. **Show attribution.** "Data by Coingecko API" must stay visible on screens that show its data.

## Newer pieces to know

- `server/quote.ts` serializes Jupiter quote calls. Do not add parallel quote calls: the key-free limit is low.
- `src/lib/txVerify.ts` must keep blocking approvals, authority changes, direct transfers, wrong close destinations, unexpected system instructions and SOL overspend. Any change needs a matching test in `tests/txverify.test.ts`.
- Tokenized stock comparison matches a token to its company by symbol prefix and then confirms membership. Never skip the confirmation.
- Coingecko has no underlying stock exchange price. Do not claim a premium or discount to the stock market.

## Commands

```bash
bun install
bun run server    # API on :3001
bun run dev       # app on :5173, proxies /api to the server
bun run check     # lint and typecheck, must show 0 errors
bun run test      # unit tests
```

Always run `bun run check` after editing code. Run `bun run test` after changing anything in `shared/`, `server/analysis.ts` or `src/lib/live.ts`.

## Where things are

| You want to change | Look in |
| --- | --- |
| The price impact formulas | `shared/impact.ts`, then `tests/impact.test.ts` |
| Risk flag thresholds | `server/analysis.ts`, then `tests/analysis.test.ts` |
| What the portfolio route returns | `server/portfolio.ts` and `src/lib/types.ts` (keep both in step) |
| Token page numbers | `server/token.ts`, `src/pages/Token.tsx`, `src/components/app/SizePanel.tsx` |
| Unwind plan rules | `server/unwind.ts`, `src/components/app/UnwindPlanner.tsx` |
| Live watch and alerts | `server/stream.ts`, `src/hooks/useLiveWatch.ts`, `src/lib/live.ts` |
| Swaps | `server/swap.ts`, `src/hooks/useSwapFlow.ts`, `src/components/app/SwapSheet.tsx`, `SwapQuote.tsx` |
| Wallet connection | `src/lib/wallet.tsx` |
| Colors, fonts, tokens | `src/index.css`, `tailwind.config.js` |
| In-app documentation | `src/content/docs.tsx` |

## Working rules

- Read a file before editing it. Extend what exists. Do not replace working code with a new scaffold.
- Keep files small and focused. Split anything past about 300 lines.
- Change files in the right layer. Calls to providers belong in `server/`, never in components.
- When you change a response shape, update the server, `src/lib/types.ts`, the screens that read it, [api.md](./api.md), and the API section on the landing page.
- When you change a number or rule that users can see, update the methodology docs and the FAQ.
- Do not add lint suppressions. Fix the cause.
- Do not edit `src/main.tsx` beyond what is needed, and keep its `installShareSync()` call.
- Do not fabricate balances, prices, charts, addresses, hashes or progress. Use real data or an honest empty state.
- No emojis in the interface. Use icons from `lucide-react`.
- Write plain, direct text. The word "onchain" has no hyphen.

## Process pitfalls (local and sandbox)

- Restart `bun run server` after changing anything in `server/`. It does not hot reload.
- Restart Vite after changing `vite.config.ts` or `.env`. Neither hot reloads.
- Stop the old API server before starting a new one. A second start fails with "Is port 3001 in use?" and the old code keeps running.
- Never run two Vite servers at once.
- Keep `server.allowedHosts: true` in `vite.config.ts`.
- On phones the "Built with Arc Studio" badge is lifted above the tab bar by a rule in `src/index.css`. Keep it if you change the tab bar height.

## Definition of done

- `bun run check` and `bun run test` pass.
- The changed screens work at desktop and phone widths, with loading, error and empty states.
- No secrets were added or printed.
- Docs and types match the code.
- The README still describes what the app does.
