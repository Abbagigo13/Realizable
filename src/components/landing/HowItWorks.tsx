import { ClipboardPaste, Layers, SlidersHorizontal, Route } from 'lucide-react'
import { Section } from '@/components/landing/Section'
import { Reveal } from '@/components/ui/Reveal'

const STEPS = [
  {
    icon: ClipboardPaste,
    title: 'Paste an address',
    body: 'Any Solana wallet or treasury address. No connection, no signature, nothing to install.',
  },
  {
    icon: Layers,
    title: 'Read the pools',
    body: 'For each token we pull its pools, liquidity, recent trades and top holders from Coingecko API onchain data.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Size the exit',
    body: 'We estimate the price impact of selling your position and the largest size you could sell at a limit you set.',
  },
  {
    icon: Route,
    title: 'Plan the unwind',
    body: 'Get a schedule of smaller sales to USDC that keeps price impact under your limit, and sell each step from your own wallet if you choose.',
  },
]

export function HowItWorks() {
  return (
    <Section id="how" label="How it works" title="From address to exit plan in four steps.">
      <ol className="relative grid gap-px overflow-hidden rounded-xl border border-hairline bg-hairline md:grid-cols-4">
        {STEPS.map((step, i) => (
          <li key={step.title} className="bg-bg">
            <Reveal delay={i * 0.07} className="flex h-full flex-col p-6 md:p-7">
              <div className="flex items-center justify-between">
                <span className="mono text-[12px] text-violet-soft">Step 0{i + 1}</span>
                <step.icon className="h-5 w-5 text-subtle" aria-hidden />
              </div>
              <h3 className="mt-10 text-xl font-medium text-ink">{step.title}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-muted">{step.body}</p>
            </Reveal>
          </li>
        ))}
      </ol>
    </Section>
  )
}
