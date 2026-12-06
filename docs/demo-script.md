# Demo video script

Target length: 2 minutes 45 seconds. A shorter cut is at the bottom.

Spoken lines are in quotes. What is on screen is in plain text. Numbers change with live data, so read them off the screen on the day instead of memorizing them.

## Before you record (10 minutes)

1. **Wake the API.** Open `https://realizable.onrender.com/health` and wait for `"keyConfigured":true`. A sleeping free service takes about a minute.
2. **Use the deployed site** in a normal browser tab, not the Arc Studio preview. Wallet extensions often do not load in the preview.
3. **Warm the pages you will show.** Open the landing page, then analyze the wallet and token once so the first take is not waiting on a cold cache.
4. **Use these public addresses.** You do not need to hold tokens: the analysis only reads public wallets, and the demo never signs anything big.

   | Use | Address |
   | --- | --- |
   | Main wallet to analyze | `9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM` |
   | Second wallet for Treasury | `8N2ssXZGJbvVLszanERuCJpLZd2nuADgpZwLkDDxwNnS` |

   Open `/app/wallet/9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM` directly. Both wallets hold the TRUMP token, so the Treasury scene shows a real overlap. At the time of writing the second wallet held almost all of its value in TRUMP, with a realizable value far below the paper value, which makes a clear story. Check the numbers on the day.

   These are other people's public wallets. Call them "a public wallet" on camera and do not name or guess who owns them.
5. **Your own wallet, for the sell scene only.** Install a Solana wallet extension. The sell scene sells a very small amount of SOL (about 5 dollars) from your own wallet, so it needs a little SOL in it (SOL for fees is enough). You stop at the safety checks and decline in the wallet, so nothing is sent. If your wallet has no SOL, show only the wallet picker and say what happens next.
6. **Screen.** Browser at 1440 wide, zoom 100 percent, hide bookmarks, turn on Do Not Disturb. Record at 1080p. Use a headset mic and one take per section.
7. **Skip the scheduling flow on camera.** It has not been run with real funds. Mention it in one honest sentence at most.

## The script

### 0:00 to 0:15 The problem (landing page hero)

On screen: the landing page headline, "Know what you can actually sell."

"Your wallet says you hold a number. But for small Solana tokens, that number is fiction. If your position is bigger than the pool behind it, you can not sell it for the price on screen. Realizable shows what you could really get."

### 0:15 to 0:35 Real data, right now (scroll to the live cards)

On screen: the wallet card and the tokenized stock card with their charts.

"These two cards are live from the Coingecko API, no mock data. A real public wallet, showing realizable value next to paper value. And a tokenized stock, with its price, a seven day chart, and how much of it you could actually sell."

### 0:35 to 1:05 Analyze a wallet (click Analyze on the wallet card)

On screen: the wallet page for the main public wallet. Point at the big number, then paper value and the gap. Click the Gap column to sort.

The largest gaps in this wallet are a stablecoin and a staked token. Say it before a judge does: "The biggest gaps here are a stablecoin and a staked token, which can usually be redeemed outside pools, so they overstate the cost. The real story is in the long tail." Then scroll to TRUMP and the other memecoins with the thin liquidity and concentrated holder flags.

"The big number is what this wallet could realistically exit. Here is the paper value, and here is the gap, the value lost to price impact if you sold each holding in one go. Sort by gap and the worst offenders come to the top. Each token carries risk flags: thin liquidity, concentrated holders, or suspected wash trading, plus a safe size, the most you could sell under a two percent impact."

Tap one tokenized stock tag if there is one. "Tokenized stocks are tagged too."

### 1:05 to 1:40 One token, and checking our own model (open a token, drag the slider)

On screen: click TRUMP in the holdings. The page opens with this wallet's position already filled in, so the sale size starts at what the wallet holds. Drag the size slider and watch the impact curve and proceeds change. Press Get quotes (it takes about ten seconds, so keep talking).

"Open a token and drag the size. Price impact and proceeds update instantly. But a model is only worth trusting if it is checked, so one click asks Jupiter what four different sizes would really cost. The diamonds are real quotes, drawn over our curve. Close in the middle, and honestly rougher at the extremes, and the screen says so."

### 1:40 to 2:00 Same stock, different issuers (scroll to the comparison on the stock token)

On screen: the stock comparison table.

"For a tokenized stock, the same company is issued by several teams. Compare them by price against the aggregate, and by how much you could actually sell. One issuer has millions of depth. Another has a few thousand. Same stock, very different exit."

### 2:00 to 2:25 From analysis to action (unwind plan, sell sheet)

On screen: go back and open SOL from the holdings. Set the size to about 5 dollars and build the unwind plan. Press Sell on step one, connect your own wallet, show the quote and the Checked before you sign list. The app will say your connected wallet is not the address you analyzed. That is expected, so say so: "This is a demo wallet, so the app warns that I am not the owner of the one I am analyzing." Then decline in your wallet.

"For a big position, the planner splits the exit into hourly sales under your impact limit. To act on a step, connect your own wallet. Before the wallet ever sees the transaction, the app reads it, and refuses anything a swap should never do, like approving a spender or sending your tokens somewhere else. Realizable never holds funds or keys."

### 2:25 to 2:45 Treasuries (open Treasury, two wallets, then Share)

On screen: Treasury page. Add the two public wallets from the table above. Show the combined result and the line that says selling together is worth less than adding the wallets up. That line appears because both wallets hold TRUMP. Then show the CSV download or the share card.

"And for a DAO or treasury, combine several wallets. A token held in two of them is one position, so the number is honest. Export a spreadsheet, or share a card."

### 2:45 to 2:55 Close

On screen: the landing page footer with the attribution line.

"Realizable uses Coingecko wallet balances, pools, holders, tokenized stock data and the live WebSocket. Built for the Trading and Financial Markets track. Estimates only, and the sell flow is mainnet and unaudited, so it ships with warnings and small amounts first. Thank you."

## Word count and pacing

About 380 spoken words, which is about 2 minutes 30 at a calm pace, leaving room for clicks and pauses. If you run long, cut the stock comparison section first, then the treasury section.

## Two minute cut

Keep the problem, the live cards, the wallet analysis, the token slider with the quote check, and the close. Cut the stock comparison, the sell sheet and the treasury. Mention the three in the closing line: "It also compares tokenized stock issuers, checks swaps before signing, and combines wallets for treasuries."

## Rehearse the exact path once

Run it once without recording, with the real addresses:

1. `/app/wallet/9Wz...` loads and shows holdings with sparklines.
2. Clicking TRUMP opens the token page, and Get quotes finishes without a rate limit message.
3. Opening SOL, setting about 5 dollars and building a plan shows one step, and Sell opens the wallet picker.
4. Your wallet shows a quote and the safety checks. If it says there is no route or not enough balance, your wallet holds less SOL than the sale, so lower the size.
5. Treasury with both addresses shows the combined number and the overlap line.

If any step is slow, wait a minute and retry. The free API host and the data provider both rate limit.

## Honesty checklist

Say it, and do not overstate it.

- Everything is an estimate from pool liquidity, before fees.
- The quote check exists because the model is rougher on very large sizes.
- Stablecoins and staked tokens can often be redeemed outside pools, so their gap overstates the cost.
- The sell flow moves real funds on mainnet and is not independently audited.
- Scheduled sales were tested against Jupiter with an empty wallet, not a full run with funds.
- The analyzed wallets are other people's public addresses. Say "a public wallet".
- Do not say "audited", "safe" or "guaranteed".

## Backup plan

If the API is asleep or Coingecko is rate limited on the day, record the section again after waiting a minute. If a live number looks wrong, do not explain it on camera: re-record, or point at the estimate label. Keep one full run as a safety copy.

## Upload checklist

- Title: "Realizable: see what a Solana wallet could really sell"
- Description: one line, the live site, the GitHub repository, and "Data by Coingecko API"
- Captions on, because many judges watch muted
- Link the video in the submission and in the README
