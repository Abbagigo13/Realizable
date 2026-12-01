# Realizable

> Built with Arc Studio

Project memory for future agents and humans.

## What this app does

Realizable shows what a Solana wallet's tokens are worth on paper versus what they could be sold for, using pool liquidity from Coingecko API. It is a hackathon entry (Long Tail, Trading & Financial Markets). It is not an Arc or EVM app and has no smart contracts.

## Tech stack

- Frontend: React 18, Vite, TypeScript, Tailwind v3, React Router, TanStack Query, Framer Motion
- Server: Bun, plain `node:http`, in `server/`. Port 3001. Vite proxies `/api` to it (the `/api` prefix is stripped).
- Shared math: `shared/impact.ts`, used by both the server and the browser so numbers match.
- Data: Coingecko Pro API (REST and WebSocket). Key in `.env` as `COINGECKO_API_KEY`. Server only, never `VITE_`.
- Swaps: Jupiter Swap API V2 (`/order`, `/execute`) via `server/swap.ts`. Optional `JUPITER_API_KEY`, server only. Mainnet, real funds.

## Key decisions

- Depth model: `total_reserve_in_usd` from Coingecko is the token side only, so depth D = that value and impact = size / (D + size). Do not halve it.
- Realizable value is null (shown "Unavailable") when a token has no pool, never zero.
- Holder and wash checks run only on the 10 largest holdings to limit API calls.
- Live watch: one shared upstream WebSocket in `server/stream.ts`, fanned out over SSE. Opt-in, max 5 tokens, 10 minute cap, because each update costs API credits.
- Design: dark editorial, violet brand, orange only for "the gap". Plan in `docs/frontend-plan.md`.
- Swap safety: the server only builds unsigned orders and relays signed transactions. Signing happens in the user's own browser wallet through the Wallet Standard (`src/lib/wallet.tsx`). Never add private-key handling. The sell flow needs a ticked confirmation and a quote under 30 seconds old.
- USDC mint on Solana (`EPjFWdd5...`) comes from Circle's USDC address page, because the built-in chain registry has no Solana entry.
- No fabricated numbers anywhere. The hero chart is labeled as an illustration.

## Docs

Full project documentation is in `docs/`. Start with `docs/agents.md` for the rules and `docs/architecture.md` for the design.

## Key files

- `src/pages/` Landing, AppHome, Wallet, Token
- `src/components/landing/` landing sections; `src/components/app/` dashboard pieces; `src/components/ui/` primitives
- `src/lib/live.ts` live re-pricing and alert logic
- `server/portfolio.ts`, `server/token.ts`, `server/unwind.ts`, `server/stream.ts`

## To run

```bash
bun install
bun run server   # terminal 1
bun run dev      # terminal 2
bun run check    # lint and typecheck
```

## Share links

- Keep shareable state in the URL path or query, never the `#fragment`, and never put a secret in a URL.
- Keep the `installShareSync()` call in `src/main.tsx`.
