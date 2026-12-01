import { Tag } from '@/components/ui/Tag'
import { formatPercent, formatUsd, timeAgo } from '@/lib/format'
import type { Portfolio } from '@/lib/types'

export function HeroValue({ portfolio, live }: { portfolio: Portfolio; live?: boolean }) {
  const gapPct = portfolio.paperValueUsd > 0 ? (portfolio.gapUsd / portfolio.paperValueUsd) * 100 : 0

  return (
    <section aria-label="Portfolio summary" className="grain relative overflow-hidden rounded-2xl border border-hairline bg-raised/70 p-6 md:p-8">
      <div className="flex items-center justify-between gap-3">
        <p className="label">Realizable value</p>
        <Tag tone="success">
          <span className={live ? 'h-1.5 w-1.5 animate-pulse rounded-full bg-success' : 'h-1.5 w-1.5 rounded-full bg-success'} aria-hidden />
          {live ? 'Live' : `Updated ${timeAgo(portfolio.updatedAt)}`}
        </Tag>
      </div>
      <p className="display num mt-4 text-[64px] leading-none text-ink md:text-[88px]">{formatUsd(portfolio.realizableValueUsd)}</p>

      <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-hairline bg-hairline">
        <div className="bg-bg p-4">
          <dt className="label">Paper value</dt>
          <dd className="num mt-2 text-xl text-ink">{formatUsd(portfolio.paperValueUsd)}</dd>
        </div>
        <div className="bg-bg p-4">
          <dt className="label">The gap</dt>
          <dd className="num mt-2 text-xl text-ember">
            {formatUsd(portfolio.gapUsd)} <span className="text-sm text-ember/80">({formatPercent(gapPct)})</span>
          </dd>
        </div>
      </dl>
      <p className="mt-5 text-[13px] leading-relaxed text-muted">
        Estimated from pool liquidity, before fees. The gap is value lost to price impact if you sold each holding in one go. Stablecoins and
        staked tokens can often be redeemed outside pools.
      </p>
      {portfolio.noPoolCount > 0 && (
        <p className="mt-3 rounded-lg border border-hairline bg-bg px-3 py-2.5 text-[13px] leading-relaxed text-muted">
          <span className="num text-ink">{formatUsd(portfolio.noPoolValueUsd)}</span> across {portfolio.noPoolCount}{' '}
          {portfolio.noPoolCount === 1 ? 'token has' : 'tokens have'} no tradable pool and {portfolio.noPoolCount === 1 ? 'is' : 'are'} left out of these totals.
        </p>
      )}
    </section>
  )
}
