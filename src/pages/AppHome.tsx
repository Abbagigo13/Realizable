import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AppHeader } from '@/components/app/AppHeader'
import { AddressInput } from '@/components/AddressInput'
import { TokenSearch } from '@/components/TokenSearch'
import { Reveal } from '@/components/ui/Reveal'
import { cn } from '@/lib/cn'

type Mode = 'wallet' | 'token'

const MODES: Array<{ id: Mode; label: string }> = [
  { id: 'wallet', label: 'A wallet' },
  { id: 'token', label: 'A token' },
]

const COPY: Record<Mode, { title: string; body: string; note: string }> = {
  wallet: {
    title: 'Whose tokens should we price for exit?',
    body: 'Paste a Solana wallet or treasury address. You will see paper value, realizable value and the gap between them, token by token.',
    note: 'Analysis is read only. A wallet is needed only if you choose to sell.',
  },
  token: {
    title: 'Can you get out of it before you get in?',
    body: 'Search a token or paste its address to see how much of it you could sell at your price impact limit, and what getting in and out would cost.',
    note: 'Nothing is bought or sold here. This only reads pool data.',
  },
}

export default function AppHome() {
  const [mode, setMode] = useState<Mode>('wallet')
  const copy = COPY[mode]

  return (
    <>
      <AppHeader />
      <main id="main" className="mx-auto flex min-h-[calc(100dvh-64px)] max-w-[760px] flex-col justify-center px-5 pb-24 pt-10 md:px-8">
        <Reveal>
          <div role="tablist" aria-label="What to check" className="mb-8 inline-flex rounded-full border border-white/12 p-1">
            {MODES.map((item) => (
              <button
                key={item.id}
                id={`mode-${item.id}`}
                role="tab"
                type="button"
                aria-selected={mode === item.id}
                aria-controls="mode-panel"
                tabIndex={mode === item.id ? 0 : -1}
                onClick={() => setMode(item.id)}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
                    event.preventDefault()
                    const next = item.id === 'wallet' ? 'token' : 'wallet'
                    setMode(next)
                    document.getElementById(`mode-${next}`)?.focus()
                  }
                }}
                className={cn(
                  'min-h-[44px] rounded-full px-5 text-sm font-medium transition-colors',
                  mode === item.id ? 'bg-white/[0.1] text-ink' : 'text-muted hover:text-ink',
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          <p className="label">Analyze {mode === 'wallet' ? 'an address' : 'a token'}</p>
          <h1 className="display mt-4 text-[44px] leading-[1] text-ink md:text-[68px]">{copy.title}</h1>
          <p className="mt-5 max-w-[52ch] text-[16px] leading-relaxed text-muted">{copy.body}</p>
        </Reveal>
        <Reveal delay={0.08} className="mt-9">
          <div role="tabpanel" id="mode-panel" aria-labelledby={`mode-${mode}`}>
            {mode === 'wallet' ? <AddressInput autoFocus /> : <TokenSearch autoFocus />}
            <p className="mt-3 px-4 text-[12.5px] text-subtle">{copy.note}</p>
          </div>
          <p className="mt-8 px-4 text-[14px] text-muted">
            Looking after more than one wallet?{' '}
            <Link to="/app/treasury" className="text-ink underline decoration-white/25 underline-offset-4 hover:decoration-violet-soft">
              Combine them in treasury mode
            </Link>
            .
          </p>
        </Reveal>
      </main>
    </>
  )
}
