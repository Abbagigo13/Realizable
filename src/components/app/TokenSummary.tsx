import { Tag } from '@/components/ui/Tag'
import { TokenLogo } from '@/components/ui/TokenLogo'
import { formatPercent, formatUsd, timeAgo } from '@/lib/format'
import type { TokenReport } from '@/lib/types'

export function TokenSummary({ report }: { report: TokenReport }) {
  const symbol = report.symbol ?? 'Token'
  const share = report.topHolderSharePct

  return (
    <section aria-label="Token summary" className="grain relative overflow-hidden rounded-2xl border border-hairline bg-raised/70 p-6 md:p-8">
      <div className="flex items-start gap-4">
        <TokenLogo src={report.imageUrl} symbol={symbol} className="h-12 w-12 text-sm" />
        <div className="min-w-0">
          <h1 className="display truncate text-[40px] leading-none text-ink">{symbol}</h1>
          <p className="mt-1 truncate text-sm text-muted">{report.name ?? 'Unknown token'}</p>
        </div>
      </div>

      <dl className="mt-8 space-y-px overflow-hidden rounded-xl border border-hairline bg-hairline">
        <div className="flex items-center justify-between bg-bg p-4">
          <dt className="label">Price</dt>
          <dd className="num text-ink">{report.priceUsd === null ? 'Unavailable' : `$${report.priceUsd < 1 ? report.priceUsd.toPrecision(3) : report.priceUsd.toFixed(2)}`}</dd>
        </div>
        <div className="flex items-center justify-between bg-bg p-4">
          <dt className="label">Token in pools</dt>
          <dd className="num text-ink">{formatUsd(report.totalLiquidityUsd)}</dd>
        </div>
        <div className="flex items-center justify-between bg-bg p-4">
          <dt className="label">Top 10 holders</dt>
          <dd className="num text-ink">{share === null ? 'Unavailable' : formatPercent(share)}</dd>
        </div>
      </dl>

      {share !== null && (
        <div className="mt-4" aria-hidden>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-violet" style={{ width: `${Math.min(share, 100)}%` }} />
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        {report.concentratedHolders && <Tag tone="ember">Concentrated holders</Tag>}
        {report.washVolumeSuspected && <Tag tone="ember">Wash volume suspected</Tag>}
        {!report.concentratedHolders && !report.washVolumeSuspected && <Tag tone="success">No flags</Tag>}
      </div>

      <p className="mt-5 text-[12.5px] leading-relaxed text-subtle">
        Token in pools is the value of this token sitting in all of its pools, which is what a sale pushes against. Holder share excludes liquidity pool accounts. Updated {timeAgo(report.updatedAt)}.
      </p>
    </section>
  )
}
