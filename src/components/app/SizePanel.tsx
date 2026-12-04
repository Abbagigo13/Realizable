import { useState, type ChangeEvent } from 'react'
import { CheckCircle2, TriangleAlert } from 'lucide-react'
import { ImpactCurve } from '@/components/charts/ImpactCurve'
import { QuoteCheck } from '@/components/app/QuoteCheck'
import { useJupiterQuotes } from '@/hooks/useJupiterQuotes'
import { Tag } from '@/components/ui/Tag'
import { cn } from '@/lib/cn'
import { formatPercent, formatUsd } from '@/lib/format'
import { impactPct, realizableUsd, roundTripLossPct, safeSizeUsd } from '@/lib/impact'

export const LIMIT_OPTIONS = [1, 2, 5, 10]

interface Props {
  mint: string
  liquidityUsd: number
  sizeUsd: number
  limitPct: number
  onSize: (usd: number) => void
  onLimit: (pct: number) => void
}

export function sizeRange(liquidityUsd: number, sizeUsd: number) {
  const minUsd = 10 ** Math.max(1, Math.floor(Math.log10(Math.max(liquidityUsd * 0.001, 10))))
  const maxUsd = 10 ** Math.ceil(Math.log10(Math.max(liquidityUsd * 2, sizeUsd * 1.5, minUsd * 100)))
  return { minUsd, maxUsd }
}

const toText = (usd: number) => (usd >= 100 ? String(Math.round(usd)) : usd.toFixed(2))

export function SizePanel({ mint, liquidityUsd, sizeUsd, limitPct, onSize, onLimit }: Props) {
  const { minUsd, maxUsd } = sizeRange(liquidityUsd, sizeUsd)
  const quotes = useJupiterQuotes(mint)
  const [text, setText] = useState(toText(sizeUsd))

  const logMin = Math.log10(minUsd)
  const logMax = Math.log10(maxUsd)
  const slider = Math.round(((Math.log10(Math.min(Math.max(sizeUsd, minUsd), maxUsd)) - logMin) / (logMax - logMin)) * 1000)

  const impact = impactPct(sizeUsd, liquidityUsd)
  const receive = realizableUsd(sizeUsd, liquidityUsd)
  const safe = safeSizeUsd(liquidityUsd, limitPct)
  const within = impact <= limitPct
  const roundTrip = roundTripLossPct(sizeUsd, liquidityUsd)

  function onType(event: ChangeEvent<HTMLInputElement>) {
    const raw = event.target.value.replace(/[^0-9.]/g, '')
    setText(raw)
    const n = Number(raw)
    if (Number.isFinite(n) && n > 0) onSize(n)
  }

  function onSlide(event: ChangeEvent<HTMLInputElement>) {
    const t = Number(event.target.value) / 1000
    const usd = 10 ** (logMin + (logMax - logMin) * t)
    const rounded = usd >= 100 ? Math.round(usd) : Math.round(usd * 100) / 100
    setText(toText(rounded))
    onSize(rounded)
  }

  return (
    <section aria-label="Sale size" className="rounded-2xl border border-hairline bg-raised/60 p-5 md:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="display text-[30px] leading-none text-ink">If you sold</h2>
        <Tag>Estimated</Tag>
      </div>

      <div className="mt-6 flex flex-col gap-5 md:flex-row md:items-end">
        <div className="md:w-[260px]">
          <label htmlFor="sale-size" className="label">
            Sale size in USD
          </label>
          <div className="mt-2 flex items-center rounded-xl border border-white/12 bg-bg px-4 focus-within:border-violet-soft/70">
            <span className="text-lg text-subtle" aria-hidden>
              $
            </span>
            <input
              id="sale-size"
              value={text}
              onChange={onType}
              inputMode="decimal"
              autoComplete="off"
              className="num min-h-[52px] w-full bg-transparent pl-2 text-2xl text-ink outline-none"
            />
          </div>
        </div>

        <div className="flex-1">
          <label htmlFor="sale-slider" className="sr-only">
            Sale size slider
          </label>
          <input
            id="sale-slider"
            type="range"
            min={0}
            max={1000}
            value={Math.min(Math.max(slider, 0), 1000)}
            onChange={onSlide}
            aria-valuetext={formatUsd(sizeUsd)}
            className="h-11 w-full cursor-pointer accent-[#8B3DFF]"
          />
          <div className="mono -mt-1 flex justify-between text-[10.5px] text-subtle">
            <span>{formatUsd(minUsd)}</span>
            <span>{formatUsd(maxUsd)}</span>
          </div>
        </div>
      </div>

      <div className="mt-6">
        <p className="label">Price impact limit</p>
        <div role="radiogroup" aria-label="Price impact limit" className="mt-2 flex flex-wrap gap-2">
          {LIMIT_OPTIONS.map((pct) => (
            <button
              key={pct}
              type="button"
              role="radio"
              aria-checked={limitPct === pct}
              onClick={() => onLimit(pct)}
              className={cn(
                'num min-h-[44px] min-w-[64px] rounded-full border px-4 text-sm transition-colors',
                limitPct === pct ? 'border-violet bg-violet/15 text-ink' : 'border-white/12 text-muted hover:border-white/30 hover:text-ink',
              )}
            >
              {pct}%
            </button>
          ))}
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-hairline bg-hairline md:grid-cols-4">
        <div className="bg-bg p-4">
          <dt className="label">Price impact</dt>
          <dd className={cn('num mt-2 text-xl', within ? 'text-ink' : 'text-ember')}>{formatPercent(impact)}</dd>
        </div>
        <div className="bg-bg p-4">
          <dt className="label">You would get</dt>
          <dd className="num mt-2 text-xl text-ink">{formatUsd(receive)}</dd>
        </div>
        <div className="bg-bg p-4">
          <dt className="label">Lost to impact</dt>
          <dd className="num mt-2 text-xl text-ember">{formatUsd(sizeUsd - receive)}</dd>
        </div>
        <div className="bg-bg p-4">
          <dt className="label">Safe size at {limitPct}%</dt>
          <dd className="num mt-2 text-xl text-violet-soft">{formatUsd(safe)}</dd>
        </div>
      </dl>

      <p className={cn('mt-4 flex items-start gap-2 text-[14px]', within ? 'text-muted' : 'text-ember')} role="status">
        {within ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden /> : <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
        {within
          ? `This sale stays within your ${limitPct}% limit.`
          : `This sale is over your ${limitPct}% limit. Selling ${formatUsd(sizeUsd - safe)} less, or splitting it up, would bring it within.`}
      </p>

      <p className="num mt-3 text-[13px] leading-relaxed text-muted">
        Thinking of buying instead? Getting {formatUsd(sizeUsd)} in and back out, each at today&apos;s price, would cost about{' '}
        <span className="text-ink">{formatPercent(roundTrip)}</span> ({formatUsd((sizeUsd * roundTrip) / 100)}), before fees.
      </p>

      <div className="mt-6 rounded-xl border border-hairline bg-bg p-3 md:p-4">
        <ImpactCurve liquidityUsd={liquidityUsd} minUsd={minUsd} maxUsd={maxUsd} sizeUsd={sizeUsd} limitPct={limitPct} safeUsd={safe} quotes={quotes.points} className="block max-w-full" />
        <p className="mono mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[10.5px] uppercase tracking-[0.08em] text-subtle">
          <span className="flex items-center gap-2">
            <span className="inline-block h-[3px] w-4 bg-violet" aria-hidden />
            Within limit
          </span>
          <span className="flex items-center gap-2">
            <span className="inline-block h-[3px] w-4 bg-ember" aria-hidden />
            Over limit
          </span>
          {quotes.points.length > 0 && (
            <span className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-2.5 rotate-45 border-[1.5px] border-ink" aria-hidden />
              Jupiter quote
            </span>
          )}
        </p>
      </div>

      <QuoteCheck depthUsd={liquidityUsd} points={quotes.points} status={quotes.status} total={quotes.total} message={quotes.message} onRun={(sizes) => void quotes.run(sizes)} />
    </section>
  )
}
