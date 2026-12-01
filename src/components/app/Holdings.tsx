import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { Sparkline } from '@/components/charts/Sparkline'
import { Change } from '@/components/ui/Change'
import { Tag } from '@/components/ui/Tag'
import { TokenLogo } from '@/components/ui/TokenLogo'
import { formatCompact, formatUsd } from '@/lib/format'
import type { Holding, RiskFlag } from '@/lib/types'

const FLAG_LABEL: Record<RiskFlag, string> = {
  low_liquidity: 'Low liquidity',
  concentrated_holders: 'Concentrated holders',
  wash_volume: 'Wash volume suspected',
}

function Flags({ holding }: { holding: Holding }) {
  if (holding.flags.length === 0 && holding.realizableValueUsd !== null) {
    return holding.checked ? <Tag tone="success">No flags</Tag> : <Tag>Not checked</Tag>
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {holding.realizableValueUsd === null && <Tag tone="danger">No tradable pool</Tag>}
      {holding.flags.map((flag) => (
        <Tag key={flag} tone="ember">
          {FLAG_LABEL[flag]}
        </Tag>
      ))}
    </div>
  )
}

function Money({ value, estimated }: { value: number | null; estimated?: boolean }) {
  if (value === null) return <span className="text-subtle">Unavailable</span>
  return (
    <span className="num text-ink">
      {formatUsd(value)}
      {estimated && <span className="mono ml-1.5 align-middle text-[9.5px] uppercase tracking-[0.08em] text-subtle">Est.</span>}
    </span>
  )
}

const NATIVE_SOL = '11111111111111111111111111111111'
const WRAPPED_SOL = 'So11111111111111111111111111111111111111112'

function tokenHref(holding: Holding, wallet: string) {
  const mint = holding.mint === NATIVE_SOL ? WRAPPED_SOL : holding.mint
  const size = Math.round(holding.paperValueUsd * 100) / 100
  return `/app/token/${mint}?wallet=${wallet}&size=${size}`
}

function gapOf(holding: Holding): number | null {
  return holding.realizableValueUsd === null ? null : holding.paperValueUsd - holding.realizableValueUsd
}

type SortKey = 'paper' | 'realizable' | 'gap' | 'safe'
const SORTABLE: Array<{ key: SortKey; label: string }> = [
  { key: 'paper', label: 'Paper' },
  { key: 'realizable', label: 'Realizable' },
  { key: 'gap', label: 'Gap' },
  { key: 'safe', label: 'Safe size' },
]

function sortValue(holding: Holding, key: SortKey): number | null {
  if (key === 'paper') return holding.paperValueUsd
  if (key === 'realizable') return holding.realizableValueUsd
  if (key === 'safe') return holding.safeSizeUsd
  return gapOf(holding)
}

export function Holdings({ holdings: input, wallet }: { holdings: Holding[]; wallet: string }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' } | null>(null)

  const holdings = useMemo(() => {
    if (!sort) return input
    const factor = sort.dir === 'desc' ? -1 : 1
    // Rows with no value for this column always go last.
    return [...input].sort((a, b) => {
      const x = sortValue(a, sort.key)
      const y = sortValue(b, sort.key)
      if (x === null && y === null) return 0
      if (x === null) return 1
      if (y === null) return -1
      return (x - y) * factor
    })
  }, [input, sort])

  function toggle(key: SortKey) {
    setSort((current) => (current?.key === key ? (current.dir === 'desc' ? { key, dir: 'asc' } : null) : { key, dir: 'desc' }))
  }

  return (
    <>
      {/* Desktop and tablet: a dense table. */}
      <div className="hidden overflow-hidden rounded-xl border border-hairline md:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Token holdings with paper value, realizable value and risk flags</caption>
          <thead className="bg-raised">
            <tr>
              {[
                { label: 'Token' },
                { label: '7 days' },
                { label: 'Paper', key: 'paper' as SortKey },
                { label: 'Realizable', key: 'realizable' as SortKey },
                { label: 'Gap', key: 'gap' as SortKey },
                { label: 'Safe size', key: 'safe' as SortKey },
                { label: 'Risk' },
              ].map((column) => (
                <th
                  key={column.label}
                  scope="col"
                  className="label px-4 py-3 font-medium"
                  aria-sort={column.key && sort?.key === column.key ? (sort.dir === 'desc' ? 'descending' : 'ascending') : undefined}
                >
                  {column.key ? (
                    <button type="button" onClick={() => toggle(column.key)} className="label inline-flex min-h-[32px] items-center gap-1 hover:text-ink">
                      {column.label}
                      {sort?.key === column.key && (sort.dir === 'desc' ? <ArrowDown className="h-3 w-3" aria-hidden /> : <ArrowUp className="h-3 w-3" aria-hidden />)}
                    </button>
                  ) : (
                    column.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {holdings.map((holding) => {
              const gap = gapOf(holding)
              return (
                <tr key={holding.mint} className="border-t border-hairline transition-colors hover:bg-white/[0.035]">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <TokenLogo src={holding.logoUrl} symbol={holding.symbol} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Link to={tokenHref(holding, wallet)} className="font-medium text-ink underline decoration-white/20 underline-offset-4 hover:decoration-violet-soft">
                            {holding.symbol}
                          </Link>
                          {holding.tokenizedStock && <Tag tone="violet">Stock</Tag>}
                        </div>
                        <p className="num text-[12px] text-subtle">{formatCompact(holding.balance)} held</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <Sparkline data={holding.history} width={84} height={28} />
                      <Change value={holding.change24hPct} className="text-[12px]" />
                    </div>
                  </td>
                  <td className="num px-4 py-3.5 text-muted">{formatUsd(holding.paperValueUsd)}</td>
                  <td className="px-4 py-3.5">
                    <Money value={holding.realizableValueUsd} estimated={holding.estimated} />
                  </td>
                  <td className="num px-4 py-3.5 text-ember">{gap === null ? <span className="text-subtle">n/a</span> : formatUsd(gap)}</td>
                  <td className="px-4 py-3.5">
                    <Money value={holding.safeSizeUsd} />
                  </td>
                  <td className="px-4 py-3.5">
                    <Flags holding={holding} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile: one card per token, built for a thumb. */}
      <div role="group" aria-label="Sort holdings" className="-mx-5 mb-3 flex gap-2 overflow-x-auto px-5 md:hidden">
        {SORTABLE.map((option) => (
          <button
            key={option.key}
            type="button"
            onClick={() => toggle(option.key)}
            aria-pressed={sort?.key === option.key}
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-full border px-4 text-sm ${sort?.key === option.key ? 'border-violet bg-violet/15 text-ink' : 'border-white/12 text-muted'}`}
          >
            {option.label}
            {sort?.key === option.key && (sort.dir === 'desc' ? <ArrowDown className="h-3 w-3" aria-hidden /> : <ArrowUp className="h-3 w-3" aria-hidden />)}
          </button>
        ))}
      </div>
      <ul className="space-y-3 md:hidden">
        {holdings.map((holding) => {
          const gap = gapOf(holding)
          return (
            <li key={holding.mint} className="rounded-xl border border-hairline bg-raised/60 p-4">
              <div className="flex items-center gap-3">
                <TokenLogo src={holding.logoUrl} symbol={holding.symbol} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Link to={tokenHref(holding, wallet)} className="inline-flex min-h-[44px] items-center font-medium text-ink">
                      {holding.symbol}
                      <span className="ml-2 text-[12px] font-normal text-violet-soft">Details</span>
                    </Link>
                    {holding.tokenizedStock && <Tag tone="violet">Stock</Tag>}
                  </div>
                  <p className="num text-[12px] text-subtle">{formatCompact(holding.balance)} held</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Sparkline data={holding.history} width={76} height={26} />
                  <Change value={holding.change24hPct} className="text-[12px]" />
                </div>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="label">Paper</dt>
                  <dd className="num mt-1 text-muted">{formatUsd(holding.paperValueUsd)}</dd>
                </div>
                <div>
                  <dt className="label">Realizable</dt>
                  <dd className="mt-1">
                    <Money value={holding.realizableValueUsd} estimated={holding.estimated} />
                  </dd>
                </div>
                <div>
                  <dt className="label">Gap</dt>
                  <dd className="num mt-1 text-ember">{gap === null ? <span className="text-subtle">n/a</span> : formatUsd(gap)}</dd>
                </div>
                <div>
                  <dt className="label">Safe size</dt>
                  <dd className="mt-1">
                    <Money value={holding.safeSizeUsd} />
                  </dd>
                </div>
              </dl>
              <div className="mt-4">
                <Flags holding={holding} />
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}
