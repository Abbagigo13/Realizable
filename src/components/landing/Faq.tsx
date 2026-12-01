import { Section } from '@/components/landing/Section'
import { Accordion, type AccordionItem } from '@/components/ui/Accordion'

const ITEMS: AccordionItem[] = [
  {
    question: 'How accurate is realizable value?',
    answer:
      'It is an estimate. For standard constant-product pools it is close. For concentrated-liquidity pools it is rougher, and those rows carry an Estimated tag. Real prices at the moment you sell can differ.',
  },
  {
    question: 'Does Realizable hold or move my funds?',
    answer:
      'No. Analysis is read only and needs no wallet. If you choose to sell, the swap is prepared for you to review and sign in your own wallet, and it runs on Solana mainnet with real funds. Realizable never holds your tokens or your keys.',
  },
  {
    question: 'Which tokens and pools are covered?',
    answer:
      'Solana tokens that have pools on Coingecko API onchain data. A token with no tradable pool shows as unavailable, not as zero.',
  },
  {
    question: 'What about tokenized stocks and stablecoins?',
    answer:
      'They are treated like any other token: if they have onchain pools, they get a realizable value, and tokenized stocks are marked with a Stock tag. Their pools vary a lot in depth, so check each one.',
  },
  {
    question: 'What is a wash volume check?',
    answer:
      "It compares a pool's daily trades with the number of different wallets trading, and with the pool's size. Very many trades from very few wallets, on a pool that turns over several times a day, is flagged as suspected. It is a heuristic, not proof.",
  },
  {
    question: 'Why does a stablecoin or staked SOL show a big gap?',
    answer:
      'Realizable measures selling into onchain pools. Issuers of stablecoins and liquid staking tokens often let you redeem directly, which is not limited by pool depth. Treat the gap on those tokens as the cost of exiting through pools only.',
  },
  {
    question: 'Why not just use the listed price?',
    answer:
      'A listed price reflects small trades. Selling a larger position moves the price against you. Realizable shows how much.',
  },
  {
    question: 'Are there rate limits?',
    answer:
      'The data provider applies limits to API keys. Realizable caches responses and backs off when a limit is reached, and it tells you when data is stale instead of hiding it.',
  },
  {
    question: 'How does the live watch work, and what does it cost?',
    answer:
      'It is opt-in. When you turn it on, the server opens one Coingecko WebSocket stream for your five largest tokens and relays it to your browser. Each streamed update uses a small amount of API credit, so it stops after ten minutes and you can resume.',
  },
  {
    question: 'Is this financial advice?',
    answer: 'No. It is an estimation tool. Check current prices and your own risk before you trade.',
  },
]

export function Faq() {
  return (
    <Section id="faq" label="FAQ" title="Questions people ask first.">
      <div className="max-w-[860px]">
        <Accordion items={ITEMS} />
      </div>
    </Section>
  )
}
