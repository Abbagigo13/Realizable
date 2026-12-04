import { ArrowUpRight, BookOpen, Database, Lock, Scale } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Section } from '@/components/landing/Section'
import { Reveal } from '@/components/ui/Reveal'

const DOCS = [
  {
    icon: BookOpen,
    slug: 'methodology',
    title: 'Methodology',
    body: 'Realizable value is the amount you would receive selling a position into the deepest available pools, after estimated price impact. Safe size is the largest sale that stays under the impact limit you choose.',
  },
  {
    icon: Database,
    slug: 'data-sources',
    title: 'Data sources',
    body: 'Balances, prices, pool liquidity, trading activity and top holders all come from Coingecko API onchain endpoints. Pools are read per token, and only for your largest holdings, to keep calls few.',
  },
  {
    icon: Scale,
    slug: 'accuracy',
    title: 'Accuracy and limits',
    body: 'Impact is estimated from the value of the token sitting in its pools, using constant-product math. That is close for standard pools and rougher for concentrated-liquidity pools, so every figure carries an Estimated tag. Fees are not included. Tokens you can redeem with an issuer, such as stablecoins and staked SOL, can often be redeemed outside the pools.',
  },
  {
    icon: Lock,
    slug: 'security',
    title: 'Security',
    body: 'Read-only analysis, no custody and no private keys. Selling is optional and signed in your own wallet, after the app reads the transaction and blocks anything a swap should not do. The data provider key lives on the server and is never sent to the browser or committed to the repository.',
  },
]

export function Documentation() {
  return (
    <Section id="docs" label="Documentation" title="How the numbers are made." intro="Short, plain guides to what Realizable calculates and where it can be wrong. Open any card to read the full page.">
      <div className="grid gap-4 md:grid-cols-2">
        {DOCS.map((doc, i) => (
          <Reveal key={doc.title} delay={(i % 2) * 0.06}>
            <Link
              to={`/docs/${doc.slug}`}
              className="group block h-full rounded-xl border border-hairline bg-raised/50 p-6 transition-colors duration-200 hover:border-white/20 hover:bg-white/[0.04] md:p-8"
            >
              <div className="flex items-center justify-between">
                <doc.icon className="h-5 w-5 text-violet-soft" aria-hidden />
                <ArrowUpRight className="h-4 w-4 text-subtle transition-colors group-hover:text-ink" aria-hidden />
              </div>
              <h3 className="mt-8 text-xl font-medium text-ink">{doc.title}</h3>
              <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-muted">{doc.body}</p>
            </Link>
          </Reveal>
        ))}
      </div>
    </Section>
  )
}
