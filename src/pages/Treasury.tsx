import { useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import { Download, Printer } from 'lucide-react'
import { AppHeader } from '@/components/app/AppHeader'
import { HeroValue } from '@/components/app/HeroValue'
import { Holdings } from '@/components/app/Holdings'
import { StateCard } from '@/components/app/StateCard'
import { TreasuryWallets, type WalletStatus } from '@/components/app/TreasuryWallets'
import { Skeleton } from '@/components/ui/Skeleton'
import { Button } from '@/components/ui/Button'
import { ApiError, api } from '@/lib/api'
import { formatUsd } from '@/lib/format'
import { holdingsToCsv, loadWallets, mergePortfolios, saveWallets, type SavedWallet } from '@/lib/treasury'
import type { Portfolio } from '@/lib/types'

function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.kind === 'rate_limited') return 'Rate limited, retry soon'
    if (error.kind === 'not_found') return 'No tokens found'
    if (error.kind === 'unreachable') return 'Server unreachable'
  }
  return 'Could not load'
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export default function Treasury() {
  const [wallets, setWallets] = useState<SavedWallet[]>(() => loadWallets())
  const [openedAt] = useState(() => new Date())

  const results = useQueries({
    queries: wallets.map((wallet) => ({
      queryKey: ['portfolio', wallet.address],
      queryFn: () => api<Portfolio>(`/portfolio/${encodeURIComponent(wallet.address)}`),
      retry: false,
      staleTime: 30_000,
    })),
  })

  const statuses: WalletStatus[] = wallets.map((wallet, i) => ({
    wallet,
    loading: results[i]?.isLoading ?? false,
    error: results[i]?.error ? errorText(results[i].error) : null,
    portfolio: results[i]?.data ?? null,
  }))

  const loaded = statuses.flatMap((s) => (s.portfolio ? [s.portfolio] : []))
  const failed = statuses.filter((s) => s.error).length
  const merged = loaded.length > 0 ? mergePortfolios(loaded) : null
  const separately = loaded.reduce((sum, p) => sum + p.realizableValueUsd, 0)
  const overlapCost = merged ? Math.max(0, separately - merged.realizableValueUsd) : 0
  const pending = statuses.some((s) => s.loading)

  function update(next: SavedWallet[]) {
    setWallets(next)
    saveWallets(next)
  }

  return (
    <>
      <AppHeader />
      <main id="main" className="mx-auto max-w-[1200px] px-5 pb-24 pt-8 md:px-8 md:pt-12">
        <p className="label no-print">Treasury</p>
        <h1 className="display mt-3 max-w-[18ch] text-[44px] leading-[1.02] text-ink md:text-[60px]">One treasury, one honest number.</h1>
        <p className="mt-4 max-w-[60ch] text-[16px] leading-relaxed text-muted">
          Combine up to five wallets. A token held in several of them is one position, because it all sells into the same pools. Export the result
          as a spreadsheet or a printable report.
        </p>
        <p className="mt-2 hidden text-[13px] text-subtle print:block">Report generated {openedAt.toUTCString()}</p>

        <div className="no-print mt-8">
          <TreasuryWallets
            statuses={statuses}
            onAdd={(wallet) => update([...wallets, wallet])}
            onRemove={(address) => update(wallets.filter((w) => w.address !== address))}
            onRetry={(address) => void results[wallets.findIndex((w) => w.address === address)]?.refetch()}
          />
        </div>

        <div className="mt-10">
          {wallets.length === 0 ? null : !merged && pending ? (
            <div className="space-y-4" aria-busy="true" aria-label="Loading treasury">
              <Skeleton className="h-64 w-full" />
              <Skeleton className="h-48 w-full" />
            </div>
          ) : !merged ? (
            <StateCard tone="danger" title="No wallet could be loaded" body="Each wallet failed to load. Check the addresses or retry from the list above." />
          ) : (
            <div className="space-y-8">
              <div className="grid gap-8 lg:grid-cols-[400px_1fr] lg:items-start">
                <div className="space-y-4 lg:sticky lg:top-24">
                  <HeroValue portfolio={merged} />
                  {overlapCost > 0.5 && (
                    <p className="rounded-xl border border-hairline bg-raised/60 px-4 py-3 text-[13px] leading-relaxed text-muted">
                      Selling together is worth <span className="num text-ink">{formatUsd(overlapCost)}</span> less than adding up each wallet on its own,
                      because shared tokens push the same pools.
                    </p>
                  )}
                  {failed > 0 && (
                    <p role="status" className="rounded-xl border border-ember/30 bg-ember/10 px-4 py-3 text-[13px] leading-relaxed text-ember">
                      {failed} {failed === 1 ? 'wallet' : 'wallets'} could not be loaded and {failed === 1 ? 'is' : 'are'} left out of these totals.
                    </p>
                  )}
                  <div className="no-print flex flex-wrap gap-3">
                    <Button
                      variant="secondary"
                      onClick={() => download(`realizable-treasury-${openedAt.toISOString().slice(0, 10)}.csv`, holdingsToCsv(merged.holdings, merged.limitPct))}
                    >
                      <Download className="h-4 w-4" aria-hidden /> Download CSV
                    </Button>
                    <Button variant="secondary" onClick={() => window.print()}>
                      <Printer className="h-4 w-4" aria-hidden /> Print or save as PDF
                    </Button>
                  </div>
                </div>
                <section aria-label="Combined holdings" className="min-w-0">
                  <div className="mb-4 flex items-end justify-between">
                    <h2 className="display text-[32px] leading-none text-ink">Combined holdings</h2>
                    <span className="label">{merged.shownCount} tokens</span>
                  </div>
                  <Holdings holdings={merged.holdings} wallet="" />
                  <p className="mt-4 text-[12.5px] leading-relaxed text-subtle">
                    Safe size is the most you could sell while keeping price impact under {merged.limitPct}%. Each wallet shows its largest 100 holdings. Holder and
                    trading checks run on the 10 largest holdings of each wallet.
                  </p>
                </section>
              </div>
            </div>
          )}
        </div>
        <p className="mt-10 text-center text-[12px] text-subtle">
          Data by{' '}
          <a href="https://www.coingecko.com/en/api" target="_blank" rel="noopener noreferrer" className="text-muted underline decoration-white/20 underline-offset-4 hover:text-ink">
            Coingecko API
          </a>
          . Realizable values are estimates.
        </p>
      </main>
    </>
  )
}
