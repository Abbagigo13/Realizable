import { Link } from 'react-router-dom'
import { Landmark } from 'lucide-react'
import { Skeleton } from '@/components/ui/Skeleton'
import { Tag } from '@/components/ui/Tag'
import { useStockComparison } from '@/hooks/useStockComparison'
import { formatPercent, formatUsd } from '@/lib/format'
import { safeSizeUsd } from '@/lib/impact'

/** For a tokenized stock: the same company's tokens from other issuers on Solana, side by side. */
export function StockCompare({ mint, limitPct }: { mint: string; limitPct: number }) {
  const { data, isLoading, isError } = useStockComparison(mint, true)

  if (isLoading) {
    return (
      <section aria-busy="true" role="status">
        <span className="sr-only">Comparing issuers</span>
        <Skeleton className="h-48 rounded-2xl" />
      </section>
    )
  }
  // Not every token Coingecko calls a stock can be matched to its company. Say nothing instead of guessing.
  if (isError || !data || data.rows.length === 0) return null

  const deepest = data.rows[0]
  const others = data.rows.filter((row) => !row.current)

  return (
    <section aria-label="Same stock, other issuers" className="rounded-2xl border border-hairline bg-raised/60 p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="display text-[28px] leading-none text-ink">
          Same stock, {data.rows.length === 1 ? 'one issuer' : `${data.rows.length} issuers`} on Solana
        </h2>
        <Tag tone="violet">
          <Landmark className="h-3 w-3" aria-hidden />
          {data.assetName} · {data.assetSymbol}
        </Tag>
      </div>
      <p className="mt-3 max-w-[64ch] text-[14px] leading-relaxed text-muted">
        Different companies issue tokens for the same stock, and their pools are not equally deep. Coingecko&apos;s aggregate tokenized price for {data.assetName} is{' '}
        <span className="num text-ink">{data.aggregatePriceUsd === null ? 'unavailable' : formatUsd(data.aggregatePriceUsd)}</span>
        {data.otherChains > 0 ? `, and it trades on ${data.otherChains} other chains too` : ''}.
      </p>

      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <caption className="sr-only">Tokens for the same stock on Solana, with price against the aggregate and how much you could sell</caption>
          <thead>
            <tr className="label">
              <th scope="col" className="py-2 pr-4 font-medium">Token</th>
              <th scope="col" className="py-2 pr-4 font-medium">Price</th>
              <th scope="col" className="py-2 pr-4 font-medium">Vs aggregate</th>
              <th scope="col" className="py-2 pr-4 font-medium">Token in pools</th>
              <th scope="col" className="py-2 font-medium">Safe size at {limitPct}%</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row) => (
              <tr key={row.mint} className="border-t border-hairline">
                <td className="py-3 pr-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {row.current ? (
                      <span className="font-medium text-ink">{row.symbol}</span>
                    ) : (
                      <Link to={`/app/token/${row.mint}`} className="font-medium text-ink underline decoration-white/20 underline-offset-4 hover:decoration-violet-soft">
                        {row.symbol}
                      </Link>
                    )}
                    {row.current && <Tag tone="violet">This token</Tag>}
                    {row.mint === deepest.mint && data.rows.length > 1 && <Tag tone="success">Deepest</Tag>}
                  </div>
                  <p className="mono text-[11px] text-subtle">{row.issuer ?? 'Issuer unknown'}</p>
                </td>
                <td className="num py-3 pr-4 text-ink">{row.priceUsd === null ? 'n/a' : formatUsd(row.priceUsd)}</td>
                <td className={`num py-3 pr-4 ${row.premiumPct !== null && Math.abs(row.premiumPct) >= 3 ? 'text-ember' : 'text-muted'}`}>
                  {row.premiumPct === null ? 'n/a' : `${row.premiumPct > 0 ? '+' : ''}${formatPercent(row.premiumPct)}`}
                </td>
                <td className="num py-3 pr-4 text-muted">{formatUsd(row.depthUsd)}</td>
                <td className="num py-3 text-violet-soft">{row.depthUsd > 0 ? formatUsd(safeSizeUsd(row.depthUsd, limitPct)) : 'No pool'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {others.some((row) => row.premiumPct !== null && Math.abs(row.premiumPct) >= 3) && (
        <p role="status" className="mt-4 rounded-lg border border-ember/30 bg-ember/[0.06] px-3 py-2.5 text-[13px] leading-relaxed text-ember">
          A price far from the aggregate on a thin pool usually means a stale or one-sided market, not a bargain. Check the pool size before trading it.
        </p>
      )}

      <p className="mt-4 text-[12.5px] leading-relaxed text-subtle">
        Coingecko provides the tokenized market only. It does not provide the stock&apos;s price on a stock exchange, so this is not a comparison with the exchange price, and tokens
        can trade away from it, especially when markets are closed.
      </p>
    </section>
  )
}
