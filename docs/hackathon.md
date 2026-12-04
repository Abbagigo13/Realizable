# Hackathon notes

Realizable is an entry to **Long Tail**, a Solana hackathon run by Coingecko API and Superteam.

## The event

| | |
| --- | --- |
| Name | Long Tail: a Coingecko API Hackathon on Solana |
| Build window | 1 to 15 December |
| Submit by | 15 December, 23:59 UTC, on Superteam Earn |
| Results | 22 December |
| Prizes | $25,000 in USDC plus one-year Coingecko API plans, across four tracks and 20 winners |
| Access | Every registered builder gets free Analyst plan access until 31 December |
| Theme | Solana tokens across the long tail, from Bitcoin to tokenized stocks to tokens minted seconds ago |

Check the Superteam Earn page for the current rules, tracks and judging details. This file records what we know from the Builder Kit and the event page, and does not guess at anything else.

## Rules we are following

- **Build your own idea.** The Builder Kit's reference builds are for learning. A reference with a new skin is not considered for prizes.
- **Use Solana.** The product must use Solana.
- **Credit the data.** "Data by Coingecko API" is shown wherever its data appears.
- **Keep keys out of the repo.** The key lives in `.env`, and `.env.example` shows only names. A leaked key takes an entry out of the running.
- **Webhooks are not included** in hackathon access, and we do not use them.

## Our track

**Trading & Financial Markets.** The track brief is "Trading bots, backtesters and tools that help traders and treasuries find, size, execute and manage positions."

| Brief | What Realizable does |
| --- | --- |
| Find | Flags thin liquidity, concentrated holders and suspected wash volume. Marks tokenized stocks. Shows which holdings cannot really be sold. |
| Size | Shows the largest sale that stays under a price impact limit, and a size slider with a live impact curve. |
| Execute | Plans an unwind into hourly sales and lets the user sell each step to USDC from their own wallet. |
| Manage | Live liquidity watch with alerts, live re-pricing of the whole portfolio, and a CSV export of the plan. |

## The idea and why it is not a reskin

Every tracker shows `balance x price`. For long-tail tokens that number is often fiction, because selling pushes the price against you. Realizable puts the gap between paper value and what you could actually receive on the main screen. Treasuries, DAOs and anyone holding grants or airdrops can see it before they try to sell.

The Builder Kit's reference builds cover a wallet view, a market agent, a decision log and analytics. Ours differs in purpose: it answers one question none of them do, "how much of this can I really sell, and how?".

## Coingecko API features we use

| Capability | Where |
| --- | --- |
| Wallet balances with USD value and liquidity | Portfolio |
| Token data, pools, trading activity, top holders, token info | Token page, risk flags |
| Coin price history | 7 day charts |
| Tokenized stock category and coin platforms | Stock tags, live example card |
| Token OHLCV | Chart fallback |
| WebSocket token price and liquidity | Live watch |
| Pool search by name | Token search before buying |
| Wallet balances for several addresses | Treasury mode |
| Real world asset list, per company token lists and aggregate tokenized price | Same stock, other issuers |

## Demo script (about 3 minutes)

1. **Hook.** On the landing page, point at the live example cards: the real wallet value versus its realizable value, and the tokenized stock card.
2. **Paste an address.** Open a real wallet. Show the headline gap, then sort by Gap and open the worst offender.
3. **Size it.** On the token page, drag the slider. Show impact and proceeds changing, and the safe size at the limit. Press "Get quotes" and show real Jupiter quotes landing on the curve, and say where the model is off.
4. **Plan it.** Build the unwind plan for a large position. Show the hourly schedule and export the CSV.
5. **Tokenized stock.** Open the stock card from the landing page and show the same company's tokens from different issuers, with their very different exit depth.
6. **Sell (optional, tiny amount).** Point at the safety checks first. Open the sell sheet, connect a wallet, show the quote next to our estimate, then stop before signing unless you are using a small test amount you control.
7. **Watch.** Back on the wallet page, press Watch live and show values updating and the alerts panel.
8. **Close.** Show the docs pages and the honest limits, and say what is next.

Keep any real wallet you show to public data or your own.

## Submission checklist

- [ ] Deployed app opens in a normal browser tab, with the server running and keys set on the host.
- [ ] Repository link is ready, with `README.md`, `.env.example` and the `docs/` folder.
- [ ] No keys in the repository or its history.
- [ ] "Data by Coingecko API" is visible on every screen with its data.
- [ ] `bun run check` and `bun run test` pass.
- [ ] The three headline flows work end to end: analyze, size, plan.
- [ ] The sell flow was tried by the owner with a small amount, or is clearly described as untested for others.
- [ ] Submit on Superteam Earn before 15 December, 23:59 UTC, with any extra items the form asks for.

## Honest limits

- Estimates use constant-product maths and ignore fees. Concentrated-liquidity pools are rougher.
- Stablecoins and staked tokens can often be redeemed outside pools, so their gap overstates the cost.
- The wash volume flag is a heuristic.
- Only the 100 largest holdings are analyzed, and the 10 largest get the deeper checks.
- The server keeps its cache in memory and runs as a single instance.
- The scheduled sale was tested against Jupiter's real services with an empty wallet, but never with funds. The sell flow has not been audited and is mainnet only. The browser reads the transaction and blocks obvious theft patterns, but it cannot see inside the swap programs.
- Coingecko does not provide a stock's exchange price, so tokenized stocks are compared with each other and with Coingecko's aggregate tokenized price, not with the stock market.

## What is next

- Run a full schedule and cancellation with real funds, and add scheduling for SOL.
- Alerts that reach you when the tab is closed.
- Cover more of the long tail: tokens still on bonding curves, and tokenized ETFs and commodities.
- Track realized versus estimated proceeds, to improve the model with real results.
