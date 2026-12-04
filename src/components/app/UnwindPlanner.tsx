import { useState } from 'react'
import { CalendarClock, Check, Copy, Download, ExternalLink, Route } from 'lucide-react'
import { ApiError } from '@/lib/api'
import { ScheduleSheet } from '@/components/app/ScheduleSheet'
import { SwapSheet } from '@/components/app/SwapSheet'
import { Button } from '@/components/ui/Button'
import { Tag } from '@/components/ui/Tag'
import { formatPercent, formatUsd } from '@/lib/format'
import { realizableUsd } from '@/lib/impact'
import { solanaTxUrl } from '@/lib/solana'
import { useUnwindPlan } from '@/hooks/useUnwindPlan'
import type { UnwindPlan } from '@/lib/types'

interface Props {
  mint: string
  symbol: string
  liquidityUsd: number
  sizeUsd: number
  limitPct: number
  /** Today's price, used to set an optional price floor on a scheduled sale. */
  priceUsd: number | null
  /** The address whose holdings were analyzed, if known. */
  analyzed: string | null
}

const COLLAPSED_ROWS = 8

function whenLabel(minutes: number): string {
  if (minutes === 0) return 'Now'
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `+${h > 0 ? `${h}h` : ''}${h > 0 && m > 0 ? ' ' : ''}${m > 0 ? `${m}m` : ''}`
}

function toCsv(plan: UnwindPlan, symbol: string): string {
  const header = 'step,after_minutes,sell_value_usd,price_impact_pct,expected_usdc'
  const rows = plan.chunks.map((c, i) => [i + 1, c.afterMinutes, c.sizeUsd.toFixed(2), c.impactPct.toFixed(2), c.expectedUsdc.toFixed(2)].join(','))
  return [`# Estimated unwind plan for ${symbol}. Data by Coingecko API. Not financial advice.`, header, ...rows].join('\n')
}

const SOL_MINTS = new Set(['So11111111111111111111111111111111111111112', '11111111111111111111111111111111'])

export function UnwindPlanner({ mint, symbol, liquidityUsd, sizeUsd, limitPct, priceUsd, analyzed }: Props) {
  const mutation = useUnwindPlan()
  const [built, setBuilt] = useState<{ sizeUsd: number; limitPct: number } | null>(null)
  const [showAll, setShowAll] = useState(false)
  const [copied, setCopied] = useState(false)
  const [selling, setSelling] = useState<{ afterMinutes: number; sizeUsd: number } | null>(null)
  const [sold, setSold] = useState<Record<number, string>>({})
  const [scheduling, setScheduling] = useState<'new' | 'mine' | null>(null)
  const canSchedule = !SOL_MINTS.has(mint)

  const plan = mutation.data
  const stale = Boolean(plan && built && (Math.abs(built.sizeUsd - sizeUsd) > 0.005 || built.limitPct !== limitPct))
  const oneShot = plan ? realizableUsd(plan.sizeUsd, liquidityUsd) : 0
  const saved = plan ? plan.totalExpectedUsdc - oneShot : 0
  const rows = plan ? (showAll ? plan.chunks : plan.chunks.slice(0, COLLAPSED_ROWS)) : []

  function build() {
    setBuilt({ sizeUsd, limitPct })
    setShowAll(false)
    mutation.mutate({ mint, sizeUsd, maxImpactPct: limitPct })
  }

  async function copy() {
    if (!plan) return
    try {
      await navigator.clipboard.writeText(toCsv(plan, symbol))
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  function download() {
    if (!plan) return
    const url = URL.createObjectURL(new Blob([toCsv(plan, symbol)], { type: 'text/csv' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `unwind-${symbol}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const errorMessage = mutation.error instanceof ApiError ? mutation.error.message : mutation.error ? 'Could not build the plan. Try again.' : null

  return (
    <section aria-label="Unwind plan" className="rounded-2xl border border-hairline bg-raised/60 p-5 md:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="display text-[30px] leading-none text-ink">Unwind plan</h2>
        <Tag>Estimated</Tag>
      </div>
      <p className="mt-4 max-w-[60ch] text-[15px] leading-relaxed text-muted">
        Split a {formatUsd(sizeUsd)} sale into smaller sales to USDC. Each one stays under {limitPct}% price impact and under a tenth of the token's
        recent hourly trading volume, one sale per hour.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={build} loading={mutation.isPending}>
          <Route className="h-4 w-4" aria-hidden />
          {plan ? 'Rebuild plan' : 'Build unwind plan'}
        </Button>
        {canSchedule && !plan && (
          <button type="button" onClick={() => setScheduling('mine')} className="inline-flex min-h-[44px] items-center gap-1.5 text-sm text-violet-soft hover:text-ink">
            <CalendarClock className="h-4 w-4" aria-hidden />
            My schedules
          </button>
        )}
        {stale && (
          <p role="status" className="text-[13px] text-ember">
            The size or limit changed. Rebuild to update this plan.
          </p>
        )}
      </div>

      {errorMessage && (
        <p role="alert" className="mt-4 rounded-lg border border-danger/30 bg-danger/[0.06] px-4 py-3 text-[14px] text-danger">
          {errorMessage}
        </p>
      )}

      {plan && (
        <div className={stale ? 'opacity-50 transition-opacity' : 'transition-opacity'}>
          <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-hairline bg-hairline md:grid-cols-4">
            <div className="bg-bg p-4">
              <dt className="label">You would get</dt>
              <dd className="num mt-2 text-xl text-ink">{formatUsd(plan.totalExpectedUsdc)}</dd>
            </div>
            <div className="bg-bg p-4">
              <dt className="label">Selling at once</dt>
              <dd className="num mt-2 text-xl text-muted">{formatUsd(oneShot)}</dd>
            </div>
            <div className="bg-bg p-4">
              <dt className="label">Difference</dt>
              <dd className="num mt-2 text-xl text-success">{saved >= 0 ? '+' : ''}{formatUsd(saved)}</dd>
            </div>
            <div className="bg-bg p-4">
              <dt className="label">Sales</dt>
              <dd className="num mt-2 text-xl text-ink">
                {plan.chunks.length}
                <span className="ml-1 text-sm text-subtle">over {whenLabel(plan.chunks[plan.chunks.length - 1]?.afterMinutes ?? 0).replace('+', '')}</span>
              </dd>
            </div>
          </dl>

          <ol className="mt-8" aria-label="Scheduled sales">
            {rows.map((chunk, i) => (
              <li key={chunk.afterMinutes} className="relative grid grid-cols-[72px_1fr] gap-4 pb-5 last:pb-0 md:grid-cols-[88px_1fr]">
                <span className="mono pt-1 text-right text-[12px] text-violet-soft">{whenLabel(chunk.afterMinutes)}</span>
                <div className="relative border-l border-hairline pl-5 md:pl-6">
                  <span className="absolute -left-[5px] top-2 h-2.5 w-2.5 rounded-full border-2 border-violet bg-bg" aria-hidden />
                  <p className="text-[15px] text-ink">
                    <span className="mono mr-2 text-[11px] text-subtle">#{i + 1}</span>
                    Sell <span className="num">{formatUsd(chunk.sizeUsd)}</span>
                  </p>
                  <p className="num mt-1 text-[13px] text-muted">
                    Get about {formatUsd(chunk.expectedUsdc)} · {formatPercent(chunk.impactPct)} impact
                  </p>
                  <div className="mt-2">
                    {sold[chunk.afterMinutes] ? (
                      <a
                        href={solanaTxUrl(sold[chunk.afterMinutes])}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center gap-1.5 text-[13px] text-success"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden />
                        Sold. View transaction
                        <ExternalLink className="h-3 w-3" aria-hidden />
                      </a>
                    ) : (
                      <Button variant="secondary" disabled={stale} onClick={() => setSelling({ afterMinutes: chunk.afterMinutes, sizeUsd: chunk.sizeUsd })}>
                        Sell this for USDC
                      </Button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>

          {plan.chunks.length > COLLAPSED_ROWS && (
            <button type="button" onClick={() => setShowAll(!showAll)} className="mt-4 min-h-[44px] text-sm text-violet-soft hover:text-ink">
              {showAll ? 'Show fewer' : `Show all ${plan.chunks.length} sales`}
            </button>
          )}

          {plan.truncated && (
            <p role="status" className="mt-5 rounded-lg border border-ember/30 bg-ember/[0.06] px-4 py-3 text-[14px] text-ember">
              This plan stops at {plan.chunks.length} sales. {formatUsd(plan.remainingUsd)} of the position is not scheduled. With this token's trading volume, the full exit would take longer than two days.
            </p>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => void copy()}>
              {copied ? <Check className="h-4 w-4 text-success" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
              {copied ? 'Copied' : 'Copy as CSV'}
            </Button>
            <Button variant="secondary" onClick={download}>
              <Download className="h-4 w-4" aria-hidden />
              Download CSV
            </Button>
            {canSchedule && plan.chunks.length >= 2 && (
              <Button variant="secondary" disabled={stale} onClick={() => setScheduling('new')}>
                <CalendarClock className="h-4 w-4" aria-hidden />
                Schedule this plan
              </Button>
            )}
          </div>
          {canSchedule ? (
            <p className="mt-3 text-[12.5px] leading-relaxed text-subtle">
              Scheduling signs one deposit and lets Jupiter sell each round for you. Your tokens sit in a vault that Jupiter manages until then.{' '}
              <button type="button" onClick={() => setScheduling('mine')} className="inline-flex min-h-[44px] items-center text-violet-soft underline underline-offset-4 hover:text-ink">
                See my schedules
              </button>
            </p>
          ) : (
            <p className="mt-3 text-[12.5px] leading-relaxed text-subtle">Scheduling works for tokens, not SOL. Sell SOL one step at a time above.</p>
          )}

          <p className="mt-5 text-[12.5px] leading-relaxed text-subtle">
            Assumes pool depth recovers between sales and prices hold, before fees. Realizable never holds funds or keys. Each sale is a separate swap
            on Solana mainnet that you review and sign in your own wallet, so come back for each step.
          </p>
        </div>
      )}

      {scheduling && (
        <ScheduleSheet open onClose={() => setScheduling(null)} mint={mint} symbol={symbol} plan={plan ?? null} priceUsd={priceUsd} analyzed={analyzed} initialTab={scheduling} />
      )}

      {selling && (
        <SwapSheet
          open
          onClose={() => setSelling(null)}
          mint={mint}
          symbol={symbol}
          sizeUsd={selling.sizeUsd}
          limitPct={limitPct}
          analyzed={analyzed}
          onSold={(signature) => setSold((previous) => ({ ...previous, [selling.afterMinutes]: signature }))}
        />
      )}
    </section>
  )
}
