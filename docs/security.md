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

### Checks before signing

The server builds the swap transaction, so the browser does not take it on trust. `src/lib/txParse.ts` reads the transaction's wire format and `src/lib/txVerify.ts` checks what it would do, before the wallet is ever asked to sign. A failed check blocks signing. A warning needs the person to tick that they reviewed it.

| Check | Fails when | Warns when |
| --- | --- | --- |
| Readable | The bytes are not a valid version 0 or legacy transaction. | |
| Signer | Your wallet is not one of the accounts asked to sign. | |
| Fee payer | | Someone other than you or the payer the service named pays the fee. |
| Programs | | A top level instruction calls a program not on our list (System, Compute Budget, Token, Token-2022, Associated Token Account, Memo, Jupiter v6, JupiterZ Order Engine). |
| System instructions | Anything other than a transfer or account creation, such as reassigning an account's owner. Moves more SOL out of your wallet than the amount sold (if SOL) plus a 0.01 SOL allowance for rent. | |
| Token instructions | It approves a spender, sets an authority, burns, or transfers your tokens directly, or closes your token account into someone else's address. | The destination of a close could not be read. |
| USDC destination | | Your own USDC account (derived from your address) is not listed in the transaction. |

The program ids are published by Solana and by Jupiter, and the derived USDC account is checked against real transactions in `tests/txverify.test.ts`.

What these checks do not cover:

- Instructions inside other programs (cross-program calls) are not visible in the transaction bytes, so what the Jupiter or JupiterZ programs do internally is not checked. The check limits what a hostile server can ask for, but it does not prove the swap program is honest.
- Accounts loaded from address lookup tables cannot be resolved without a network lookup, so a few checks fall back to a warning.
- A router that uses a program we do not list produces a warning, not a failure.
- Your wallet's own approval screen and simulation remain the final check. Read the amounts and accounts there.

## Scheduled sales

A scheduled sale is different from a single swap, and the difference is custody.

- **Where the tokens go.** The deposit moves your tokens into a vault that Jupiter manages. They stay there until Jupiter's keeper sells each round, or until you cancel and withdraw. Realizable never holds them.
- **No slippage control.** Jupiter's keeper sets slippage for every round. You can set a price floor, but you cannot cap slippage.
- **Sign-in.** Jupiter asks you to sign a short text message to prove you own the address. The app only signs a message that starts with Jupiter's wording and names your address. A wallet that cannot sign messages signs a transaction that is never sent, and the app refuses it unless it contains nothing but memo and compute budget instructions.
- **The access token** Jupiter returns lives in the browser's memory only. It is never stored, and closing the tab signs you out. The server forwards it with each request and never stores or logs it.
- **Deposit check.** Before your wallet sees the deposit, the app proves it moves exactly the amount and token you chose, to a token account created for your vault in the same transaction (the address is derived from the vault's key), and nothing else. Approvals, ownership changes, burns, other transfers, extra programs and extra SOL are blocked.
- **Withdrawal check.** A withdrawal is checked for what must never involve your wallet: approvals, ownership changes, burns, transfers out of your own accounts and refunds to an unexpected account. Unknown programs are flagged for review instead of blocked, because blocking could stop you from getting your tokens back.
- **What is not checked.** The vault itself is run by Jupiter and its provider, so its safety is theirs, not ours. A deposit into an account that already exists cannot be tied to the vault from the transaction alone, so it is flagged for you to confirm.
- **Not tested end to end.** There was no funded wallet to run a full schedule, deposit and cancellation on mainnet. The server routes, the sign-in and the deposit transactions were tested against Jupiter with an empty throwaway wallet. The deposit that actually lands and the withdrawal transaction were not.

## Server hardening

- **Input validation.** Addresses must match a base58 pattern. Numbers must be positive and below a maximum. The signed transaction must match a base64 pattern of bounded length. Request bodies are capped at 12,000 bytes.
- **Cross origin access.** The API sends CORS headers only to origins listed in `ALLOWED_ORIGINS`, matched exactly, with one optional wildcard for a whole domain. With the list empty, only the same site can call it. This protects visitors' browsers, not the API: anyone can still call it directly, which is why the rate limits exist.
- **Rate limiting.** Swap and quote routes allow 20 requests a minute per client, and schedule routes 60. The Coingecko client runs four calls at a time and passes `429` responses on with `retry-after`.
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
