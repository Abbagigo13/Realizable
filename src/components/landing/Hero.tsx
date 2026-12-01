import { AddressInput } from '@/components/AddressInput'
import { GapLadder, LadderLegend } from '@/components/charts/GapLadder'
import { Tag } from '@/components/ui/Tag'
import { Reveal } from '@/components/ui/Reveal'

const COVERAGE = [
  { value: '52M+', label: 'Tokens covered' },
  { value: '360+', label: 'Networks, Solana included' },
  { value: '2,000+', label: 'Exchanges, CEX and DEX' },
  { value: '13+ yrs', label: 'Historical data' },
]

export function Hero() {
  return (
    <section className="relative overflow-hidden px-5 pb-16 pt-14 md:px-10 md:pb-24 md:pt-24">
      <div className="glow-violet pointer-events-none absolute inset-x-0 top-0 h-[520px]" aria-hidden />
      <div className="relative">
        <Reveal>
          <Tag tone="violet">Solana · Long tail</Tag>
          <h1 className="display mt-6 max-w-[14ch] text-[56px] leading-[0.95] text-ink sm:text-[84px] md:text-[112px]">
            Know what you can <em className="text-violet-soft">actually</em> sell.
          </h1>
          <p className="mt-7 max-w-[54ch] text-[18px] leading-relaxed text-muted">
            A wallet shows tokens at their listed price. Realizable reads the pools behind each token and shows what you would really
            get if you exited, and how much you could sell without moving the market.
          </p>
        </Reveal>

        <Reveal delay={0.1} className="mt-10 max-w-[760px]">
          <AddressInput />
          <p className="mt-3 px-4 text-[12.5px] text-subtle">Analysis is read only and needs no wallet. Connect one only if you choose to sell. Addresses on Solana are public.</p>
        </Reveal>

        <Reveal delay={0.2} className="mt-16 md:mt-24">
          <div className="grain relative overflow-hidden rounded-2xl border border-hairline bg-raised/60 p-5 md:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="label">Paper value versus realizable value</p>
              <Tag>Illustration, not live data</Tag>
            </div>
            <GapLadder className="mt-6 h-auto w-full" />
            <div className="mt-6 flex flex-col gap-4 border-t border-hairline pt-5 md:flex-row md:items-center md:justify-between">
              <LadderLegend />
              <p className="text-[13px] text-muted">The orange part is value you would lose to slippage and thin liquidity.</p>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.1} className="mt-14">
          <p className="label mb-5">Built on Coingecko API coverage</p>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-hairline bg-hairline md:grid-cols-4">
            {COVERAGE.map((item) => (
              <div key={item.label} className="bg-bg p-5 md:p-6">
                <dt className="sr-only">{item.label}</dt>
                <dd>
                  <span className="display num text-[40px] leading-none text-ink md:text-[48px]">{item.value}</span>
                  <span className="mt-2 block text-[13px] text-muted">{item.label}</span>
                </dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </section>
  )
}
