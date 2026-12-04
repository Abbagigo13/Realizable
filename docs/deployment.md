# Deployment

Realizable has two parts: a website (static files) and an API server. You can host them together on one machine, or apart. This guide starts with the common free setup: **the website on Vercel and the API on Render**. The single machine option is further down.

## Website on Vercel, API on Render

```
Browser ──► Vercel (the website)
   │
   └──────► Render (the API) ──► Coingecko, Jupiter
```

The browser loads the site from Vercel, then calls the API on Render directly. For that to be allowed, the API must name the site in `ALLOWED_ORIGINS`, and the site must know where the API is through `VITE_API_URL`. The two values point at each other, so you set them in this order.

### Before you start

- Your code is on GitHub, with the latest changes pushed.
- You have your Coingecko API key. It goes into Render only, never into Vercel.

### 1. Deploy the API on Render

1. In the Render dashboard choose **New**, then **Blueprint**, and connect your GitHub repository. Render reads `render.yaml` and proposes one free web service called `realizable-api`.
2. When it asks for values, enter `COINGECKO_API_KEY`. For `ALLOWED_ORIGINS` enter `https://placeholder.vercel.app` for now. You will replace it in step 3. `JUPITER_API_KEY` can stay empty.
3. Apply it and wait for the first deploy to finish. Copy the service address, which looks like `https://realizable-api-xxxx.onrender.com`.
4. Check it:

   ```bash
   curl https://realizable-api-xxxx.onrender.com/health
   # {"ok":true,"keyConfigured":true}
   ```

   The first request after a pause can take about a minute. `keyConfigured:false` means the key did not reach the service, so check the environment tab.

Without a Blueprint, create a **Web Service** instead: language **Docker**, Dockerfile path `./deploy/Dockerfile.api`, Docker build context `.`, instance type **Free**, health check path `/health`, and add the same environment variables.

### 2. Deploy the website on Vercel

1. In Vercel choose **Add New**, then **Project**, and import the same repository. Leave the root directory as the repository root. `vercel.json` sets the build and the page routing.
2. Before deploying, open **Environment Variables** and add:

   | Name | Value |
   | --- | --- |
   | `VITE_API_URL` | Your Render address, with no trailing slash, for example `https://realizable-api-xxxx.onrender.com` |

   Tick Production and Preview. This value is baked into the site when it builds, so if you change it later you must redeploy. It is a public address, not a secret.
3. Deploy. Copy the site address, for example `https://realizable.vercel.app`.

### 3. Let the site call the API

1. Back in Render, open the service, then **Environment**, and set `ALLOWED_ORIGINS` to your exact Vercel address, for example `https://realizable.vercel.app`. Add your own domain too if you have one, separated by a comma. No trailing slash and no path.
2. Save. Render restarts the service.

Vercel gives every branch and pull request its own address. To allow those too, add `https://*.vercel.app` to the list. That is convenient while building, but it allows every site on that domain, so remove it once you are done.

### 4. Check that it works

1. Open the Vercel address. The two live cards on the landing page should fill in. If Render was asleep, give it about a minute.
2. Paste a Solana address and analyze it.
3. Turn on **Watch live** for a minute. Alerts and updating values mean the live stream works across both hosts.
4. Open the browser console. A message that mentions CORS means `ALLOWED_ORIGINS` does not exactly match the site address.
5. Refresh on a page like `/app/treasury`. It should reopen, not show a 404.

### What the free plans mean here

- **Render free sleeps.** A free service pauses after 15 minutes without traffic and takes about a minute to wake. Its memory resets when it sleeps, so caches and request counters start empty. The site pings the API when it loads, so the wake up starts while a visitor reads the landing page.
- **Keeping it awake for a demo or judging.** A free uptime monitor (for example UptimeRobot or cron-job.org) can request `https://your-api.onrender.com/health` every 10 minutes. One service uses about 744 of the 750 free instance hours in a month, so this fits, but it leaves no spare hours for a second free service.
- **Render may restart a free service at any time.** A live watch can drop. It reconnects on its own.
- **The API address is public.** Anyone can call it, and each call can spend your Coingecko credits. The limits in "Before you make it public" below apply.

### When something is wrong

| What you see | Likely cause | Fix |
| --- | --- | --- |
| "Could not reach the server" for about a minute, then fine | Render was asleep | Wait, then retry. Use an uptime monitor to avoid it. |
| Console says a CORS request was blocked | `ALLOWED_ORIGINS` does not match the site | Copy the exact address from the browser bar, scheme and host only. |
| Everything fails and the console shows requests to the Vercel address with `/api` | `VITE_API_URL` was not set when the site built | Set it in Vercel and redeploy. |
| `keyConfigured: false` on `/health` | The key is missing in Render | Add `COINGECKO_API_KEY` in Render's environment tab. |
| 404 when refreshing a deep link | The routing rule is missing | Make sure `vercel.json` is in the repository root and redeployed. |
| Live watch says unavailable | Render is asleep or restarting, or the per visitor limit was reached | Wait a minute, then turn it on again. |
| A change on GitHub does not show up | Auto deploy is off for that service | Both hosts redeploy on every push to the main branch by default. Check the service settings. |

## One machine instead

Realizable can also run as one process that serves the built website and the API on a single port, so any host that can run a container, or a Bun process, can run it.

## What a host must provide

| Need | Why |
| --- | --- |
| A long running process | Live watch uses Server-Sent Events and one shared Coingecko WebSocket. Functions that stop after a request cannot hold those open. |
| Bun, or the container in `deploy/Dockerfile` | The server is TypeScript run by Bun. |
| One secret: `COINGECKO_API_KEY` | Read by the server only. Never put it in a `VITE_` variable. |
| Optional: `JUPITER_API_KEY` | Raises Jupiter limits for swaps and scheduling. |
| Outbound internet | Coingecko, Jupiter and the Coingecko WebSocket. |

A static host such as Vercel can serve the website, but the API must run somewhere else, as in the Vercel and Render setup above. Serverless function hosts are a poor fit for the API itself: the live watch and the in-memory request limits need one long running process.

## Build and run

```bash
bun install
bun run build     # writes the site to dist/
bun run start     # serves dist/ and the API on $PORT (default 3001)
```

`bun run start` sets `NODE_ENV=production`, which is what makes the server also serve `dist/`. In development the Vite server serves the site and forwards `/api` to the API server, and this is switched off.

In production the site calls the API at `/api/...` on the same host. Unknown paths without a file extension return `index.html`, so deep links, refreshes and shared links work.

Set `PORT` to whatever port your host routes traffic to. Hugging Face Docker Spaces route to 7860 by default.

## With Docker

```bash
docker build -f deploy/Dockerfile -t realizable .
docker run -p 8080:8080 -e COINGECKO_API_KEY=your-key realizable
```

The image builds the site, then runs the server. The Dockerfile lives in `deploy/` so it does not get in the way of hosts that generate their own.

## Hugging Face Spaces (Docker)

Arc Studio can deploy this app to a Docker Space when your Hugging Face account is connected. Things to know first:

- Docker Spaces need a Hugging Face PRO plan on personal accounts.
- Spaces are public. Your full source is uploaded and readable, and anyone with the link can use the app.
- `COINGECKO_API_KEY` is a server secret. Arc Studio asks before pushing it as an encrypted Space secret. If you decline, the app starts but every data route returns an error until you add the secret in the Space settings.
- The container filesystem is temporary. The app keeps nothing on disk: caches and request limits are in memory and reset on every restart.

## Other hosts

Railway, Render and Fly.io all run `deploy/Dockerfile` or a plain `bun run build` then `bun run start`. Set `COINGECKO_API_KEY` as a secret, and set `PORT` if the host does not pass one.

## Before you make it public

A public URL means anyone can spend your API credits through it. The server already limits this:

- Every API route is limited to 120 requests a minute per client. Swap and quote routes allow 20, and schedule routes 60.
- One connection can hold at most 3 live watches, and each is capped at 5 tokens and 10 minutes.
- Responses are cached, so repeated views of the same address cost one upstream call per cache window.

It does not stop a determined person using many addresses. Watch your Coingecko usage after you share the link, and put your host's own protection in front if traffic grows. The limiter reads the client address from `x-forwarded-for`, which is correct behind a host's proxy and spoofable without one.

Also remember:

- Add a Content Security Policy at your host. See [security.md](./security.md).
- The sell and schedule flows move real funds on Solana mainnet and have not been independently audited.
- Links shared from a deployed app should use the deployed address. They are built from the app's share helper, not from the browser address.
- The first load downloads about 500 KB of compressed script, because the starter's wallet libraries are bundled. Splitting it is a worthwhile later job.

## Checking a deployment

```bash
curl https://your-host/api/health       # { "ok": true, "keyConfigured": true }
curl https://your-host/api/search?q=bonk
```

`keyConfigured: false` means the secret did not reach the process. Then open the site, analyze a public address, and turn on the live watch for a minute to confirm the stream works through the host's proxy.
