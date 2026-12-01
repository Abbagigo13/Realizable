import { ArrowDown, ArrowRight, Globe, KeyRound, Server } from 'lucide-react'
import type { ReactNode } from 'react'
import { Section } from '@/components/landing/Section'
import { Reveal } from '@/components/ui/Reveal'

function Node({ icon, title, lines, accent }: { icon: ReactNode; title: string; lines: string[]; accent?: boolean }) {
  return (
    <div className={`rounded-xl border p-5 ${accent ? 'border-violet/50 bg-violet/[0.07]' : 'border-hairline bg-raised/60'}`}>
      <div className="flex items-center gap-2.5 text-ink">
        <span className="text-violet-soft">{icon}</span>
        <h3 className="text-[15px] font-medium">{title}</h3>
      </div>
      <ul className="mt-3 space-y-1.5">
        {lines.map((line) => (
          <li key={line} className="text-[13.5px] leading-snug text-muted">
            {line}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Link({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 py-3 text-subtle lg:px-4 lg:py-0">
      <ArrowDown className="h-4 w-4 lg:hidden" aria-hidden />
      <ArrowRight className="hidden h-4 w-4 lg:block" aria-hidden />
      <span className="mono text-center text-[10.5px] uppercase tracking-[0.08em]">{label}</span>
    </div>
  )
}

export function Architecture() {
  return (
    <Section
      id="architecture"
      label="Architecture"
      title="Your key stays on the server."
      intro="The browser never sees the Coingecko API key. It talks to a small Realizable server, which makes the data calls and does the math."
    >
      <Reveal>
        <div className="flex flex-col items-stretch lg:flex-row lg:items-center">
          <div className="lg:w-[26%]">
            <Node icon={<Globe className="h-4 w-4" aria-hidden />} title="Your browser" lines={['React app', 'Address in, results out', 'Your own wallet signs, only if you sell']} />
          </div>
          <Link label="Same origin" />
          <div className="lg:w-[28%]">
            <Node
              accent
              icon={<Server className="h-4 w-4" aria-hidden />}
              title="Realizable server"
              lines={['Holds the API key', 'Caches and limits calls', 'Computes realizable value, safe size and plan', 'Relays the live stream to your browser', 'Builds swap orders, never holds keys']}
            />
          </div>
          <Link label="Server calls" />
          <div className="flex flex-col gap-3 lg:w-[30%]">
            <Node
              icon={<KeyRound className="h-4 w-4" aria-hidden />}
              title="Coingecko API"
              lines={['REST: wallet balances, pools, trading activity, top holders', 'WebSocket: live token prices and liquidity']}
            />
            <Node icon={<Globe className="h-4 w-4" aria-hidden />} title="Jupiter Swap API" lines={['Builds the swap order for a sale', 'Lands the transaction you signed']} />
          </div>
        </div>
      </Reveal>
      <Reveal delay={0.08}>
        <p className="mt-8 max-w-[62ch] text-[14px] leading-relaxed text-subtle">
          Analysis is read only and needs no wallet. If you choose to sell, you connect your own wallet and sign each swap there. Realizable never holds funds and never asks for a private key.
        </p>
      </Reveal>
    </Section>
  )
}
