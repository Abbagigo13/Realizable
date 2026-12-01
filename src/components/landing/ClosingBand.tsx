import { AddressInput } from '@/components/AddressInput'
import { Reveal } from '@/components/ui/Reveal'

export function ClosingBand() {
  return (
    <section className="rule px-5 py-16 md:px-10 md:py-24">
      <Reveal>
        <div className="halftone relative overflow-hidden rounded-3xl px-6 py-14 text-center md:px-16 md:py-20">
          <h2 className="display mx-auto max-w-[16ch] text-[44px] leading-[1] text-white md:text-[72px]">See the gap in your own wallet.</h2>
          <p className="mx-auto mt-5 max-w-[46ch] text-[16px] leading-relaxed text-white/85">Paste any Solana address. It takes a few seconds and needs no signup.</p>
          <div className="mx-auto mt-9 max-w-[680px] text-left">
            <AddressInput buttonLabel="Check it" />
          </div>
        </div>
      </Reveal>
    </section>
  )
}
