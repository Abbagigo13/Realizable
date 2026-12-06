# Realizable

**Know what you can actually sell.**

Realizable shows what a Solana wallet's tokens are worth on paper next to what you could really get if you sold them, using live pool liquidity from Coingecko API. It then helps you size a safe sale, plan a large exit in pieces, and sell to USDC from your own wallet.

Data by Coingecko API. An entry to the Long Tail hackathon, Trading & Financial Markets track.

## Why we built it

Wallets and trackers show `balance x price`. For small and mid-sized tokens that number is often fiction. The price you see is for a tiny trade. Sell a real position into a thin pool and the price moves against you, sometimes by half or more.

That gap matters most to the people who hold the most long-tail tokens: treasuries, DAOs, and anyone sitting on grants or airdrops. They need to know before they sell:

- How much of this is really worth selling?
- What is the biggest sale that will not wreck the price?
- If the position is too big, how do I get out in pieces?
- Is the liquidity I am relying on about to disappear?

Realizable answers those questions with numbers, and says plainly when a number is only an estimate.

## What it does

- **Marked versus realizable value.** Paste any Solana address and see paper value, realizable value and the gap, token by token.
- **Risk flags.** Thin liquidity, concentrated holders and suspected wash trading. Tokenized stocks are tagged.
- **Safe size.** The largest sale that stays under a price impact limit you choose.
- **Charts.** A 7 day trend and 24 hour change on your largest holdings.
- **Token page.** Pools, holder concentration, a size slider and a live price impact curve.
- **Unwind planner.** Splits a big position into hourly sales to USDC, each under your limit and a share of recent volume. Exports to CSV.
- **Real quote check.** One click asks Jupiter what four different sale sizes would really cost and draws them over our curve, so you can see where the model is right and where it is not.
- **Check a token before buying.** Search by name or address and see how much of it you could sell, plus what getting in and out would cost.
- **Same stock, other issuers.** For a tokenized stock, compare every issuer's token on Solana by price against the aggregate and by how much you could sell.
- **Share a result.** Download an image card, copy a link, or copy a plain summary.
- **Sell to USDC.** Connect your own Solana wallet, review a quote next to our estimate, and sign in the wallet. Before the wallet opens, the app reads the transaction and refuses it if it would approve spenders, move more SOL than needed, or send your tokens elsewhere. Realizable never holds funds or keys.
- **Treasury mode.** Combine up to five wallets. A token held in several of them is one position, so realizable value is worked out on the combined size. Export a CSV or print a report. Saved in your browser as public addresses.
- **Scheduled sales.** Turn an unwind plan into one deposit and let Jupiter sell each round for you. Your tokens sit in a Jupiter-managed vault until then, you can set a price floor, and you can cancel to get the rest back. See the limits below.
- **Live watch.** Opt-in stream of prices and pool liquidity for your largest tokens, with an alert if liquidity falls.
- **Built for phones too.** A bottom tab bar, card layouts and a compact summary bar.

Everything is read only until you press sell. All figures are estimates from pool liquidity, before fees. The docs explain the model and its limits.

## How to explore the app

1. **Start on the landing page.** Scroll to "Real data, right now" for two live cards: a public wallet and a tokenized stock, with charts.
2. **Analyze an address.** Paste a Solana address into the box (or open `/app`). Try your own, or the address on the live wallet card.
3. **Read the headline.** The big number is realizable value. Below it are paper value and the gap. Sort the holdings by Gap to find the worst offenders.
4. **Open a token.** Click any symbol. Drag the size slider and watch the price impact and proceeds change. Change the limit from 1% to 10% to see the safe size move. Press "Get quotes" to compare our curve with real Jupiter quotes.
   Or start from `/app`, switch to "A token", and search by name before you buy.
5. **Compare issuers.** Open a tokenized stock (the NVIDIA xStock card on the landing page links to one) to see the same company's tokens from other issuers. Use "Share this result" to make an image.
6. **Plan an exit.** On the token page, build an unwind plan for a large size. Copy it or download the CSV.
7. **Combine wallets.** Open `/app/treasury`, add two or three addresses (the same token in two of them shows the combined effect), then download the CSV or print the report.
8. **Watch live.** Back on the wallet page, press "Watch live". Values update, and a liquidity drop raises an alert. It stops after 10 minutes to save API credits.
9. **Try the sell flow (real money).** Each plan step has "Sell this for USDC". It needs a Solana wallet extension and runs on mainnet, so use a very small amount on a wallet you control, and read [docs/security.md](docs/security.md) first. The sheet shows the safety checks before you can sign.
10. **Schedule a sale (real money).** After building a plan, "Schedule this plan" signs one deposit into a Jupiter-managed vault. Use a very small amount first. "My schedules" lists and cancels them.
11. **Read the docs.** The in-app documentation lives at `/docs`, and the landing page has the API reference and FAQ.

## Quick start

You need [Bun](https://bun.sh) and a Coingecko API key on the Analyst plan or higher.

```bash
bun install
cp .env.example .env   # then set COINGECKO_API_KEY
bun run server         # API on http://localhost:3001
bun run dev            # app on http://localhost:5173
```

Full steps are in [docs/setup.md](docs/setup.md). To put it online, see [docs/deployment.md](docs/deployment.md), which walks through the website on Vercel and the API on Render, and also covers running everything on one machine.

### Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `COINGECKO_API_KEY` | Yes | Coingecko API key. Read by the server only. Never prefix with `VITE_`. |
| `JUPITER_API_KEY` | No | Raises Jupiter swap and scheduling limits. Server only. |
| `ALLOWED_ORIGINS` | Only if the site and API are on different hosts | The sites allowed to call the API, comma separated. Server only. |
| `VITE_API_URL` | Only if the site and API are on different hosts | The API's public address, set when the site is built. |
| `PORT` | No | API server port. Defaults to 3001. |

### Scripts

| Script | What it does |
| --- | --- |
| `bun run dev` | Start the app |
| `bun run server` | Start the API server (development) |
| `bun run build` | Build the site into `dist/` |
| `bun run start` | Production: serve the built site and the API on one port |
| `bun run check` | Lint and typecheck |
| `bun run test` | Run the unit tests |

## Tech stack

- React 18, Vite, TypeScript, Tailwind CSS, React Router, TanStack Query, Framer Motion
- A small Bun server (plain `node:http`) that holds the API keys, caches data and relays a live stream
- Coingecko API (REST and WebSocket) for onchain data, Jupiter Swap API for swaps, and the Wallet Standard for browser wallets
- Circle's native USDC on Solana as the currency every exit lands in

## Documentation

| File | What it covers |
| --- | --- |
| [docs/setup.md](docs/setup.md) | Install, environment, run |
| [docs/deployment.md](docs/deployment.md) | Hosting: requirements, Docker, Hugging Face, limits before going public |
| [docs/architecture.md](docs/architecture.md) | System design, data flows, the price impact model |
| [docs/implementation.md](docs/implementation.md) | A tour of the code and its rules |
| [docs/api.md](docs/api.md) | Every server route and upstream call |
| [docs/integration.md](docs/integration.md) | Coingecko, Jupiter, USDC and wallets |
| [docs/security.md](docs/security.md) | Threat model, protections, known gaps, mainnet notice |
| [docs/testing.md](docs/testing.md) | Automated tests and manual checklists |
| [docs/debugging.md](docs/debugging.md) | Symptoms, causes and recipes |
| [docs/feature_development.md](docs/feature_development.md) | How to add features safely |
| [docs/agents.md](docs/agents.md) | Rules for AI agents and new contributors |
| [docs/hackathon.md](docs/hackathon.md) | The event, our track, demo script and checklist |
| [docs/demo-script.md](docs/demo-script.md) | A timed 2 to 3 minute video script, with a pre-recording checklist |
| [docs/frontend-plan.md](docs/frontend-plan.md) | The original design plan |

## Limits you should know

- Estimates use constant-product maths and ignore fees. Concentrated-liquidity pools are rougher.
- Stablecoins and staked tokens can often be redeemed outside pools, so their gap overstates the real cost.
- The wash volume flag is a heuristic, not proof.
- Only the 100 largest holdings of an address are analyzed. Holder, trading and chart checks cover the 10 largest.
- The sell flow moves real funds on Solana mainnet and has not been independently audited. Test with small amounts.
- Scheduled sales put your tokens in a vault that Jupiter manages, and Jupiter's keeper chooses slippage for every round. The scheduling calls and deposit checks were tested against Jupiter with an empty wallet, but a full schedule and cancellation have not been run with real funds. Scheduling works for tokens, not SOL.
