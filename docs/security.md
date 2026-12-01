# Security

Realizable analyzes public data and can help you sell tokens for USDC. The sell flow moves real money on Solana mainnet, so read this before you deploy it or let others use it.

## Mainnet notice

Transactions on mainnet involve real funds and, once submitted, are irreversible. This code was written with Arc Studio, which does not transact on mainnet for you. You must review, test and operate any mainnet use yourself, obtain an independent professional audit, and check every address and setting before you rely on it. You are responsible for any loss or error that results from using this code.

## What is protected

| Asset | How it is protected |
| --- | --- |
| Coingecko and Jupiter keys | Held only in server environment variables. Never prefixed `VITE_`, never sent to the browser, never logged. `.env` and `.env.*` are in `.gitignore`, with `.env.example` allowed. |
| User private keys | Never touched. The wallet extension signs. The app only passes transaction bytes to the wallet and receives signed bytes back. |
| User funds | Never held. The server builds an unsigned order and forwards a signed transaction. |
| Analysis data | Public onchain data. Addresses are public. The last viewed address is kept in local storage for navigation only. |

## Trust boundaries

- **Browser to server.** Same origin through `/api`. The server sets no CORS headers, so other sites cannot call it from a browser.
- **Server to providers.** HTTPS with the keys in headers, or in the WebSocket address (the provider requires this form). The server never prints those URLs.
- **Server to wallet.** There is no direct link. The browser carries data between them.

## Swap safety

The most important question is whether a bad server could cause a bad swap. The design limits the damage:

1. The user must press "Review and sign in wallet" after ticking a mainnet acknowledgement.
2. The wallet shows its own approval screen and simulation. That screen, not this app, is the final check. Always read it.
3. Quotes older than 30 seconds are refused before signing.
4. The screen shows Jupiter's quoted impact next to our own estimate, and warns when the quote is above the limit or returns well under the sale value.
5. The app warns when the connected wallet is not the address that was analyzed.

What is not verified: the app does not decode the transaction to check its accounts and instructions before asking the wallet to sign. A compromised server could return a transaction that does something else, which the wallet's simulation would usually reveal. If you run this for other people, add transaction decoding and a check that the only token leaving the wallet is the one shown, and that USDC is the only token arriving.

## Server hardening

- **Input validation.** Addresses must match a base58 pattern. Numbers must be positive and below a maximum. The signed transaction must match a base64 pattern of bounded length. Request bodies are capped at 12,000 bytes.
- **Rate limiting.** Swap routes allow 20 requests a minute per client. The Coingecko client runs four calls at a time and passes `429` responses on with `retry-after`.
- **Live stream limits.** 5 tokens per browser, 10 minutes per session, and one shared upstream connection, so one visitor cannot multiply API cost.
- **Error handling.** Unexpected errors return a generic message and log only the message text.
- **No open relay.** `/swap/execute` only forwards to Jupiter, and only for bodies that look like a signed transaction and a request id.

## Known gaps

- The rate limiter and caches are in memory. A restart clears them, and several instances do not share them. The client address comes from `x-forwarded-for`, which only a trusted proxy should set.
- There is no sign-in, so the API is open to anyone who can reach it. Anyone can make the server spend your Coingecko credits. Put the server behind your own limits if it is public.
- There is no Content Security Policy configured. Add one at your host.
- Third-party fonts load from Google Fonts. Self-host them if you want no third-party requests.
- Token images come from Coingecko's image host.
- The wash volume and concentration flags are heuristics, not proof. Do not use them as a legal or compliance signal.
- Estimates ignore fees and model every pool as constant-product.

## Handling secrets

- Add secrets to `.env` yourself. Do not paste them into chat, issues or pull requests.
- If a key leaks, rotate it with the provider at once. The hackathon rules say a leaked key can disqualify an entry.
- Keep `.env.example` updated with names only, never values.

## Reporting a problem

If you find a security issue, report it privately to the project owner instead of opening a public issue, and include steps to reproduce.
