# Setup

How to run Realizable on your own machine.

## Requirements

- [Bun](https://bun.sh) (the project uses Bun for installs, scripts and the server).
- A Coingecko API key on the **Analyst plan or higher**. The wallet balances endpoint is Analyst and above, and the WebSocket (used by the live watch) needs a paid plan.
- Optional: a Jupiter API key. Without one, swaps use Jupiter's keyless rate limit, which is fine for trying it out.
- A Solana browser wallet (Phantom, Solflare, Backpack) only if you want to try the sell flow.

## Install

```bash
bun install
cp .env.example .env
```

Open `.env` and set your key. Never commit this file. It is already in `.gitignore`.

## Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `COINGECKO_API_KEY` | Yes | Calls Coingecko API from the server. Never prefix with `VITE_`, or the build would ship it to browsers. |
| `JUPITER_API_KEY` | No | Raises Jupiter Swap API limits. Server only. |
| `PORT` | No | Port for the API server. Defaults to `3001`. |

The server reads these through `process.env`. Bun loads `.env` on its own.

## Run

Use two terminals.

```bash
bun run server   # API on http://localhost:3001
bun run dev      # app on http://localhost:5173
```

The Vite dev server forwards every `/api/...` request to port 3001 and removes the `/api` prefix. So the browser calls `/api/portfolio/<address>` and the server sees `/portfolio/<address>`. This is set in `vite.config.ts`. Restart Vite after you change that file.

Check the server is up:

```bash
curl localhost:3001/health
# {"ok":true,"keyConfigured":true}
```

If `keyConfigured` is `false`, the server did not find `COINGECKO_API_KEY`.

## Scripts

| Script | What it does |
| --- | --- |
| `bun run dev` | Starts the Vite app. |
| `bun run server` | Starts the API server. |
| `bun run check` | Runs lint and typecheck together. Run this before every commit. |
| `bun run test` | Runs the unit tests in `tests/`. |

## Try it

1. Open `http://localhost:5173`.
2. Paste any Solana address into the box, or open the live example cards on the landing page.
3. Open a token from the holdings list to see pools, the size slider and the unwind plan.
4. Press "Watch live" on the wallet page to try the live stream. It uses API credits, so it stops after 10 minutes.

## Running inside Arc Studio

The project was built in Arc Studio. The preview shows the app, and both processes run in the sandbox. Wallet extensions often do not load inside the embedded preview, so the sell flow may show "No Solana wallet found" there. Open the deployed app in a normal browser tab to test it.

## Deploying

The app needs a host that can run a Node-compatible server, because the API keeps your keys. A static host alone will not work.

1. Build the frontend with `bunx vite build`.
2. Run `server/index.ts` with Bun on your host, with the environment variables set there.
3. Serve the built files and send every path that is not a file to `index.html`, so links like `/app/wallet/<address>` work on reload.
4. Route `/api/*` to the server and strip the `/api` prefix, as the Vite proxy does in development. Do not buffer responses on `/api/stream`, because it is a live event stream.

The server keeps its cache and rate limit counters in memory, so run a single instance, or accept that each instance has its own cache.

Before you point real users at the sell flow, read [security.md](./security.md). Swaps use real funds on Solana mainnet.
