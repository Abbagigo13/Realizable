import { Section } from '@/components/landing/Section'
import { Reveal } from '@/components/ui/Reveal'
import { Tag } from '@/components/ui/Tag'

const POINTS = [
  {
    title: 'A price is not a bid',
    body: 'A listed price tells you what the last small trade paid. It says nothing about what a large sale would get.',
  },
  {
    title: 'Pools are shallow',
    body: 'Most long tail tokens trade in a few thin pools. Selling a big position pushes the price down as you sell.',
  },
  {
    title: 'Volume can be staged',
    body: 'A few wallets trading back and forth can fake activity. Real exit capacity depends on real, independent trading.',
  },
]

export function Problem() {
  return (
    <Section
      label="The problem"
      title={
        <>
          Paper value is <em className="text-ember">not</em> exit value.
        </>
      }
      intro="Trackers multiply your balance by a price. For deep tokens that is close enough. For the long tail it can be far off, and treasuries holding grant tokens or ecosystem bags find out only when they try to sell."
    >
      <div className="grid gap-px overflow-hidden rounded-xl border border-hairline bg-hairline md:grid-cols-3">
        {POINTS.map((point, i) => (
          <Reveal key={point.title} delay={i * 0.06} className="bg-bg p-6 md:p-8">
            <p className="mono text-[12px] text-violet-soft">0{i + 1}</p>
            <h3 className="mt-4 text-xl font-medium text-ink">{point.title}</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">{point.body}</p>
          </Reveal>
        ))}
      </div>

      <Reveal className="mt-10">
        <div className="rounded-xl border border-hairline bg-raised/60 p-6 md:p-8">
          <Tag>Hypothetical example</Tag>
          <p className="display mt-5 max-w-[34ch] text-[28px] leading-[1.15] text-ink md:text-[38px]">
            Hold $50,000 of a token whose best pool has $80,000 of liquidity, and selling it all would move the price a long way.
          </p>
          <p className="mt-4 max-w-[60ch] text-[15px] leading-relaxed text-muted">
            Your wallet still shows $50,000. Realizable shows the amount you could actually receive, and the largest size you could sell
            at a price impact you choose.
          </p>
        </div>
      </Reveal>
    </Section>
  )
}
