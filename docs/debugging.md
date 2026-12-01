# Debugging

Start with the symptom, check the likely cause, then use the recipes at the bottom.

## Where to look

| What | Where |
| --- | --- |
| Server output | The terminal running `bun run server` (or `/tmp/server.log` in the Arc Studio sandbox) |
| Browser console | The browser dev tools. In Arc Studio, `console.jsonl` in the project root records console output and errors |
| Network and transaction traces | The Tracing panel in Arc Studio, or `traces.jsonl` |
| Is the server up and keyed? | `curl localhost:3001/health` |
| Is the proxy working? | `curl localhost:5173/api/health` |

The newest lines in `console.jsonl` and `traces.jsonl` are at the end. Check the timestamp before trusting an entry, since old entries may describe problems already fixed.

## Symptoms

| Symptom | Likely cause and fix |
| --- | --- |
| Wallet page says "Couldn't reach the server" | The API server is not running, or crashed. Start it with `bun run server`. A proxy answer with a non-JSON body and status 500 or higher is treated as unreachable. |
| `/health` shows `"keyConfigured": false` | `COINGECKO_API_KEY` is not in `.env`. Add it and restart the server, because Bun reads `.env` once at start. |
| Every analysis fails with "rejected the server key" | The key is wrong, expired or on a plan without the endpoint. Coingecko code `10005` means the endpoint is not in your plan, `10002` means no key, `10010` means a wrong key type. |
| "Rate limited" | Too many calls. The message includes how long to wait. The server caches results and runs four calls at once, but heavy use of large wallets can still hit the cap. Wait, or use a higher plan. |
| "No tokens found" | The address has no priced token accounts, or Coingecko does not know it. Check the address on a block explorer. |
| A token shows "Unavailable" for realizable value | The token has no tradable pool known to Coingecko. This is expected, not a bug. |
| Numbers look half as large or twice as large as expected | Someone mixed pool size (both sides) with token-side depth. See [integration.md](./integration.md). Token-side depth is the one used in the maths. |
| Charts missing on small holdings | Only the 10 largest holdings get charts and holder checks. Others show a dashed line and "Not checked". |
| A holding has no logo | Coingecko has no image for it. An initials circle is shown instead. |
| Live watch says Unavailable | The server cannot reach the Coingecko WebSocket, or your plan does not include it. Check the server log, and the key's plan. |
| Live watch shows Reconnecting for a long time | The upstream connection is dropping. The server retries with growing delays up to 30 seconds. Look for repeated close events in the log. |
| Live watch stops after 10 minutes | By design, to save credits. Press Resume. |
| Sell sheet says no wallet was found | Install a Solana wallet and reload. Extensions often do not load inside the Arc Studio preview, so use a normal browser tab. |
| "Quote expired" every time | Your connection or the wallet prompt is slow. Quotes last about 30 seconds. Get a new quote and approve faster. |
| Swap fails with an error from the router | Common causes are not holding enough of the token, price moving past slippage, or no route. The message from Jupiter is shown as is. Check the wallet on Solscan to see whether anything was sent. |
| The preview works but links to `/app/wallet/...` 404 after deploy | The host needs to send unknown paths to `index.html`. See [setup.md](./setup.md). |
| The Vite dev server returns 403 in the preview | `server.allowedHosts` in `vite.config.ts` must be `true`. |
| Changes to `vite.config.ts` or `.env` have no effect | Restart the process. Neither hot reloads. |

## Recipes

**See exactly what Coingecko returns**

```bash
curl -s "https://pro-api.coingecko.com/api/v3/ping" -H "x-cg-pro-api-key: $COINGECKO_API_KEY"
```

Never paste a key into a shared place. Use an environment variable.

**Compare the server with the browser.** Call the route from `curl` against port 3001 (no proxy), then against 5173. If only 5173 fails, the proxy or Vite config is the problem.

**Test the live stream.** `curl -N "localhost:5173/api/stream?mints=<mint>"` should print a `status` event, then `tick` events about once per second for active tokens. If nothing appears, a proxy is buffering the stream.

**Restart the API server in the sandbox.** Stop the old process before starting a new one, or the port stays in use and the new one exits with "Is port 3001 in use?". Find it with `ps aux | grep server/index` and stop the `bun run server/index.ts` process.

**Check types and lint quickly.** `bun run check` prints every error with a file and line. Fix all errors. Warnings are fine, errors are not.

**Check the numbers by hand.** For depth `D` and sale `S`, receive `D x S / (D + S)`. For example `D = 100,000` and `S = 10,000` gives about `9,090.91` received, which is 9.09% impact. If a screen disagrees with this for the same inputs, the screen is wrong. The unit tests cover this.

**Wash flag looks wrong?** It uses the deepest pool's 24 hour trades per trading wallet (30 or more) and volume of at least three times the pool's size. Look at the pool's numbers on the token page, then adjust the thresholds in `server/analysis.ts` and the tests.

## When to ask for help

If a fix needs a change to provider access (a plan upgrade, a missing endpoint, a key problem), say so plainly in the issue, and include the HTTP status and the provider's error code, never the key.
