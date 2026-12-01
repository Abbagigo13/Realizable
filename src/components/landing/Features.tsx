import { Activity, BarChart3, Gauge, PieChart, Route, ShieldAlert } from 'lucide-react'
import { Section } from '@/components/landing/Section'
import { Reveal } from '@/components/ui/Reveal'
import { Tag } from '@/components/ui/Tag'
import { cn } from '@/lib/cn'

const FEATURES = [
  {
    icon: Gauge,
    title: 'Realizable value',
    body: 'What each holding could fetch if sold, next to the paper value your wallet shows. The difference is the gap.',
    tag: 'Core',
    span: 'md:col-span-2',
  },
  {
    icon: BarChart3,
    title: 'Safe position size',
    body: 'The largest amount you could sell while keeping price impact under a limit you pick.',
    span: '',
  },
  {
    icon: ShieldAlert,
    title: 'Wash volume check',
    body: 'Flags tokens where trading looks staged, so thin real activity is not mistaken for deep liquidity.',
    span: '',
  },
  {
    icon: PieChart,
    title: 'Holder concentration',
    body: 'Shows how much of a token sits with the biggest holders, a common reason exits fail.',
    span: '',
  },
  {
    icon: Route,
    title: 'Unwind plan',
    body: 'Splits a large exit into scheduled sales to USDC, each under your impact limit and a share of hourly volume, so you do not dump in one go. Sell each step with your own wallet.',
    span: '',
  },
  {
    icon: Activity,
    title: 'Live liquidity alerts',
    body: 'Streams prices and pool liquidity for your largest tokens and warns when liquidity falls, often an early sign of trouble. Opt-in, ten minutes at a time.',
    tag: 'Live',
    span: 'md:col-span-2',
  },
]

export function Features() {
  return (
    <Section
      id="features"
      label="Features"
      title="The questions a treasury asks before it sells."
      intro="Each feature answers one plain question about a position, and says clearly when the answer is an estimate."
    >
      <div className="grid gap-4 md:grid-cols-4">
        {FEATURES.map((feature, i) => (
          <Reveal key={feature.title} delay={(i % 4) * 0.05} className={cn(feature.span || 'md:col-span-1', i === 0 || i === 5 ? 'md:col-span-2' : '')}>
            <article className="group relative h-full rounded-xl border border-hairline bg-raised/50 p-6 transition-colors duration-200 hover:border-white/20 hover:bg-white/[0.04] md:p-7">
              <div className="flex items-center justify-between">
                <feature.icon className="h-5 w-5 text-violet-soft" aria-hidden />
                {feature.tag && <Tag tone="violet">{feature.tag}</Tag>}
              </div>
              <h3 className="mt-10 text-xl font-medium text-ink">{feature.title}</h3>
              <p className="mt-3 max-w-[46ch] text-[15px] leading-relaxed text-muted">{feature.body}</p>
            </article>
          </Reveal>
        ))}
      </div>
    </Section>
  )
}
