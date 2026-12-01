import { AppHeader } from '@/components/app/AppHeader'
import { AddressInput } from '@/components/AddressInput'
import { Reveal } from '@/components/ui/Reveal'

export default function AppHome() {
  return (
    <>
      <AppHeader />
      <main id="main" className="mx-auto flex min-h-[calc(100dvh-64px)] max-w-[760px] flex-col justify-center px-5 pb-24 pt-10 md:px-8">
        <Reveal>
          <p className="label">Analyze an address</p>
          <h1 className="display mt-4 text-[44px] leading-[1] text-ink md:text-[68px]">Whose tokens should we price for exit?</h1>
          <p className="mt-5 max-w-[48ch] text-[16px] leading-relaxed text-muted">
            Paste a Solana wallet or treasury address. You will see paper value, realizable value and the gap between them, token by token.
          </p>
        </Reveal>
        <Reveal delay={0.08} className="mt-9">
          <AddressInput autoFocus />
          <p className="mt-3 px-4 text-[12.5px] text-subtle">Analysis is read only. A wallet is needed only if you choose to sell.</p>
        </Reveal>
      </main>
    </>
  )
}
