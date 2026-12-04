import type { ReactNode } from 'react'
import { BookOpen, Database, LifeBuoy, Lock, Scale } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { CodeBlock } from '@/components/ui/CodeBlock'

export interface DocSection {
  id: string
  heading: string
  body: ReactNode
}

export interface DocPage {
  slug: string
  title: string
  summary: string
  icon: LucideIcon
  sections: DocSection[]
}

const P = ({ children }: { children: ReactNode }) => <p>{children}</p>
const List = ({ items }: { items: ReactNode[] }) => (
  <ul className="list-disc space-y-2 pl-5 marker:text-violet-soft">
    {items.map((item, i) => (
      <li key={i}>{item}</li>
    ))}
  </ul>
)

export const DOCS: DocPage[] = [
  {
    slug: 'methodology',
    title: 'Methodology',
    summary: 'How paper value, realizable value, safe size and the unwind plan are calculated.',
    icon: BookOpen,
    sections: [
      {
        id: 'model',
        heading: 'The model',
        body: (
          <>
            <P>
              Selling a token into a decentralized pool moves its price against you. Realizable treats the pools as constant-product pools. Let D be the
              value of the token sitting in all of its pools, and S the value you want to sell. Both are in USD.
            </P>
            <CodeBlock
              language="formulas"
              code={`price impact   = S / (D + S)
you receive    = D x S / (D + S)
safe size at p = D x p / (1 - p)`}
            />
            <P>The safe size is the largest sale whose price impact stays at or under your limit p. The default limit is 2%.</P>
          </>
        ),
      },
      {
        id: 'example',
        heading: 'A hypothetical example',
        body: (
          <>
            <P>These numbers are made up to show the arithmetic. They are not real data.</P>
            <List
              items={[
                'D is $100,000 and you sell $10,000. Price impact is 9.09% and you receive about $9,091.',
                'At a 2% limit, the safe size is about $2,041.',
                'Selling $50,000 into the same pools has an impact of 33.3%, so you receive about $33,333.',
              ]}
            />
          </>
        ),
      },
      {
        id: 'totals',
        heading: 'Portfolio totals',
        body: (
          <List
            items={[
              'Paper value is balance times price, as a wallet shows it.',
              'Realizable value is calculated for each token on its own, then added up. Each token is assumed to be sold in one go.',
              'The gap is paper value minus realizable value.',
              'A token with no tradable pool shows as unavailable, never as zero. Its value is listed separately and left out of the totals.',
            ]}
          />
        ),
      },
      {
        id: 'flags',
        heading: 'Risk flags',
        body: (
          <List
            items={[
              'Low liquidity: selling the whole position would cost 10% or more in price impact. Checked on every token.',
              'Concentrated holders: the ten largest holders, leaving out liquidity pool accounts, hold 50% or more of the supply.',
              'Wash volume suspected: on the token’s largest pool, there are at least 30 trades per trading wallet over 24 hours, and the pool traded at least 3 times its size. It is a heuristic, not proof.',
              'Holder and trading checks, and the seven day chart, run on the ten largest holdings only, to keep the number of API calls down. Other rows show "Not checked".',
            ]}
          />
        ),
      },
      {
        id: 'unwind',
        heading: 'Unwind plan',
        body: (
          <>
            <P>Each sale in the plan is the smaller of two limits:</P>
            <List items={['the safe size at your impact limit', 'a tenth of the token’s trading volume over the last hour']} />
            <P>
              Sales are spaced one hour apart, up to 48 sales. The plan assumes pool depth recovers between sales and prices hold. If the full position
              does not fit in 48 sales, the plan says how much is left unscheduled.
            </P>
          </>
        ),
      },
      {
        id: 'selling',
        heading: 'Selling a step',
        body: (
          <>
            <P>
              Each step in an unwind plan has a sell button. It converts the step’s dollar value into a token amount using the token’s current pool
              price, asks Jupiter for a swap to USDC, and shows the quote beside our own estimate. Both a quoted and an estimated price impact are shown, so
              you can see where they differ.
            </P>
            <P>You must tick a confirmation, then sign in your own wallet. If the quote is older than 30 seconds, you are asked to get a new one first.</P>
          </>
        ),
      },
      {
        id: 'alerts',
        heading: 'Live alerts',
        body: (
          <P>
            During a live watch, Realizable remembers each token’s highest liquidity reading in the session. It alerts when liquidity first falls 10%,
            25% or 50% below that peak, and re-arms once liquidity recovers to within 5% of it.
          </P>
        ),
      },
    ],
  },
  {
    slug: 'data-sources',
    title: 'Data sources',
    summary: 'Which Coingecko API endpoints are used, and how often data is refreshed.',
    icon: Database,
    sections: [
      {
        id: 'endpoints',
        heading: 'Endpoints',
        body: (
          <>
            <P>All data comes from Coingecko API. Requests are made by the Realizable server, never by your browser.</P>
            <List
              items={[
                'Wallet balances: holdings with USD value and total pool liquidity per token.',
                'Token data: total liquidity for one token across all its pools.',
                'Token pools: pool size, volume and trading wallets, used for the wash check.',
                'Top holders: holder concentration.',
                'Token info: name, symbol and logo.',
                'Coin price charts: the seven day trend lines. Tokens without a coin listing use their pool chart instead.',
                'Coin list for the tokenized stocks category: marks holdings as tokenized stocks.',
                'WebSocket, OnchainSimpleTokenPrice channel: live price and liquidity for the live watch.',
              ]}
            />
            <P>
              Swaps use Jupiter Swap API V2. The server asks it for an order and later passes your signed transaction back to it to be sent. Quotes are
              valid for about 30 seconds.
            </P>
          </>
        ),
      },
      {
        id: 'caching',
        heading: 'Caching',
        body: (
          <List
            items={[
              'Wallet balances are cached for 1 minute.',
              'Pools and token liquidity are cached for 5 minutes.',
              'Top holders are cached for 10 minutes.',
              'Token info is cached for 1 hour.',
              'Identical requests that arrive together share one upstream call.',
            ]}
          />
        ),
      },
      {
        id: 'coverage',
        heading: 'Coverage and plans',
        body: (
          <>
            <P>
              Realizable covers Solana tokens that Coingecko API has pools for. Only the 100 largest holdings of an address are shown, and holdings under
              $1 are skipped.
            </P>
            <P>
              The wallet balances endpoint needs an Analyst plan or higher. The WebSocket needs a paid plan and charges API credits for each update, which
              is why the live watch is opt-in and time limited.
            </P>
          </>
        ),
      },
      {
        id: 'attribution',
        heading: 'Attribution',
        body: <P>Data by Coingecko API. This line appears on every screen that shows their data.</P>,
      },
    ],
  },
  {
    slug: 'accuracy',
    title: 'Accuracy and limits',
    summary: 'What the estimates leave out, and where they can be wrong.',
    icon: Scale,
    sections: [
      {
        id: 'estimates',
        heading: 'Everything is an estimate',
        body: (
          <List
            items={[
              'Fees are not included. Real swaps pay pool fees, so you would receive slightly less.',
              'Concentrated-liquidity pools hold their liquidity in price ranges. The constant-product model is rough for them, and in either direction.',
              'Splitting a sale across pools in proportion to depth is assumed. A real route may do better or worse.',
              'Prices and liquidity change while you read. Cached values can be a few minutes old, and each screen shows when it was updated.',
            ]}
          />
        ),
      },
      {
        id: 'quotes',
        heading: 'Quotes versus estimates',
        body: (
          <P>
            Jupiter’s quote comes from live routing across many pools and market makers, so it is usually closer to what you will get than our
            estimate. It also includes a swap fee and can change within seconds. Use our estimate to plan and the quote to decide.
          </P>
        ),
      },
      {
        id: 'redeemable',
        heading: 'Tokens you can redeem',
        body: (
          <P>
            Stablecoins and liquid staking tokens can often be redeemed with their issuer, which does not depend on pool depth. Realizable measures only
            exits through pools, so a large gap on those tokens is the cost of selling into pools, not of redeeming.
          </P>
        ),
      },
      {
        id: 'staged',
        heading: 'Staged volume',
        body: (
          <P>
            The wash flag can miss careful manipulation and can flag legitimate bot-heavy markets. Treat it as a reason to look closer.
          </P>
        ),
      },
      {
        id: 'advice',
        heading: 'Not financial advice',
        body: <P>Realizable is an estimation tool. Check live prices and your own risk before you trade.</P>,
      },
    ],
  },
  {
    slug: 'security',
    title: 'Security',
    summary: 'What Realizable can and cannot do with your address and your keys.',
    icon: Lock,
    sections: [
      {
        id: 'read-only',
        heading: 'Read only',
        body: (
          <List
            items={[
              'You paste an address. Addresses on Solana are public.',
              'Analysis needs no wallet connection and no signature.',
              'Realizable never asks for a private key or a seed phrase. If anything ever does, close it.',
            ]}
          />
        ),
      },
      {
        id: 'selling',
        heading: 'Selling is optional and uses your own wallet',
        body: (
          <>
            <List
              items={[
                'A wallet is only asked to connect after you press a sell button.',
                'The wallet receives one transaction at a time, shows it, and you approve or decline. Realizable never has your keys and cannot move your funds on its own.',
                'Sales run on Solana mainnet with real funds. A confirmed swap cannot be undone.',
                'Always read the amounts in your wallet window before approving. If they do not match the review screen, decline.',
              ]}
            />
            <P>You are responsible for each transaction you sign. Realizable is an estimation tool, not financial advice.</P>
          </>
        ),
      },
      {
        id: 'scheduling',
        heading: 'Scheduled sales',
        body: (
          <>
            <P>A scheduled sale is different from a single swap, because your tokens leave your wallet for a while.</P>
            <List
              items={[
                'The deposit moves your tokens into a vault that Jupiter manages. They stay there until each round sells, or until you cancel and get the unsold part back.',
                'Jupiter chooses the slippage for every round, so you cannot cap it. You can set a price floor so rounds wait while the price is low.',
                'You sign a short message to prove you own the address. The access token stays in your browser tab only.',
                'The app proves that the deposit moves exactly the amount and token you chose into an account created for your vault, and blocks anything else.',
                'The first version was tested with an empty wallet, not a full schedule with funds. Start with a very small amount.',
              ]}
            />
          </>
        ),
      },
      {
        id: 'checks',
        heading: 'Checks before you sign',
        body: (
          <>
            <P>
              The server builds each swap, so the app does not trust it blindly. Before your wallet is asked to sign, the app reads the transaction and
              refuses it if it would do something a swap should never need.
            </P>
            <List
              items={[
                'Blocked: approving another address to spend your tokens, handing over control of an account, burning or directly transferring your tokens, closing a token account into someone else, changing who owns an account, or sending more SOL than the swap needs.',
                'Blocked: a transaction that is not built for the wallet you connected, or that cannot be read.',
                'Needs your review: programs the app does not recognize, an unexpected fee payer, or a USDC account it could not find in the transaction.',
              ]}
            />
            <P>
              These checks cannot see inside the swap programs themselves, and they do not replace your wallet's approval screen. Read the amounts and
              accounts there too.
            </P>
          </>
        ),
      },
      {
        id: 'api-key',
        heading: 'The API keys',
        body: (
          <List
            items={[
              'The Coingecko key, and the optional Jupiter key, live in the server environment only. They are never sent to the browser.',
              'It is not prefixed with VITE_, so the build cannot bundle it.',
              'The repository ignores .env files and ships only .env.example, which has no value.',
            ]}
          />
        ),
      },
      {
        id: 'urls',
        heading: 'Links',
        body: <P>Shareable links hold only public data: an address, a token and a size. Nothing secret is ever put in a link.</P>,
      },
    ],
  },
  {
    slug: 'troubleshooting',
    title: 'Troubleshooting',
    summary: 'What common messages mean and what to do.',
    icon: LifeBuoy,
    sections: [
      {
        id: 'server',
        heading: 'Couldn’t reach the server',
        body: (
          <>
            <P>The app cannot reach the Realizable server. When running it yourself, start both processes:</P>
            <CodeBlock language="bash" code={'bun run server\nbun run dev'} />
          </>
        ),
      },
      {
        id: 'rate-limit',
        heading: 'Rate limited',
        body: <P>Coingecko limits how many calls a key can make each minute. Wait the number of seconds shown and try again. Repeat requests are cached, so retrying soon costs less.</P>,
      },
      {
        id: 'no-tokens',
        heading: 'No tokens found',
        body: <P>The address has no token holdings worth $1 or more, or it is not a wallet. Check the address for typos.</P>,
      },
      {
        id: 'no-pool',
        heading: 'No tradable pool',
        body: <P>Coingecko lists no pool for the token, so there is no price impact to estimate. It is shown as unavailable instead of zero.</P>,
      },
      {
        id: 'wallet',
        heading: 'No wallet found',
        body: (
          <List
            items={[
              'Install a Solana wallet such as Phantom, Solflare or Backpack, then reload.',
              'Wallet extensions may not load inside an embedded preview. Open the deployed app in a normal browser tab.',
              'Only wallets that support Solana mainnet and transaction signing are listed.',
            ]}
          />
        ),
      },
      {
        id: 'swap',
        heading: 'A swap failed or the quote expired',
        body: (
          <List
            items={[
              'Quotes last about 30 seconds. Get a new one and sign promptly.',
              'The connected wallet must hold the tokens. A wallet that does not will not get a route.',
              'If a swap fails after you signed, check your wallet and the transaction link before you try again, in case it did go through.',
              'Jupiter limits calls without a key. Setting JUPITER_API_KEY on the server raises the limit.',
            ]}
          />
        ),
      },
      {
        id: 'live',
        heading: 'The live watch is unavailable',
        body: (
          <List
            items={[
              'Check that the server is running and COINGECKO_API_KEY is set.',
              'The WebSocket needs a paid Coingecko plan.',
              'After 10 minutes the watch pauses to save API credits. Press Resume.',
            ]}
          />
        ),
      },
    ],
  },
]

export const findDoc = (slug: string) => DOCS.find((doc) => doc.slug === slug)
