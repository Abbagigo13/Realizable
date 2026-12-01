import { Tag } from '@/components/ui/Tag'
import { formatCompact, formatUsd } from '@/lib/format'
import type { PoolSummary } from '@/lib/types'

const CONCENTRATED = /clmm|whirlpool|dlmm|concentrated/i

function dexLabel(id: string) {
  return id.replace(/[-_]/g, ' ')
}

function Badges({ pool }: { pool: PoolSummary }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {CONCENTRATED.test(pool.dex) && <Tag>Concentrated, rough</Tag>}
      {pool.washVolumeSuspected && <Tag tone="ember">Wash volume suspected</Tag>}
    </div>
  )
}

export function PoolsList({ pools, totalLiquidityUsd }: { pools: PoolSummary[]; totalLiquidityUsd: number }) {
  if (pools.length === 0) return null
  return (
    <section aria-label="Pools">
      <div className="mb-4 flex items-end justify-between gap-3">
        <h2 className="display text-[30px] leading-none text-ink">Pools</h2>
        <span className="label">{pools.length} pools, largest first (both sides)</span>
      </div>

      <div className="hidden overflow-hidden rounded-xl border border-hairline md:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Liquidity pools for this token</caption>
          <thead className="bg-raised">
            <tr>
              {['Pool', 'DEX', 'Pool size', 'Share', '24h volume', 'Wallets', 'Notes'].map((heading) => (
                <th key={heading} scope="col" className="label px-4 py-3 font-medium">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pools.map((pool) => (
              <tr key={pool.address} className="border-t border-hairline transition-colors hover:bg-white/[0.035]">
                <td className="px-4 py-3.5 font-medium text-ink">{pool.name}</td>
                <td className="px-4 py-3.5 capitalize text-muted">{dexLabel(pool.dex)}</td>
                <td className="num px-4 py-3.5 text-ink">{formatUsd(pool.liquidityUsd)}</td>
                <td className="num px-4 py-3.5 text-muted">{totalLiquidityUsd > 0 ? `${Math.round((pool.liquidityUsd / totalLiquidityUsd) * 100)}%` : 'n/a'}</td>
                <td className="num px-4 py-3.5 text-muted">{formatUsd(pool.volume24hUsd)}</td>
                <td className="num px-4 py-3.5 text-muted">{formatCompact(pool.uniqueTraders24h)}</td>
                <td className="px-4 py-3.5">
                  <Badges pool={pool} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-3 md:hidden">
        {pools.map((pool) => (
          <li key={pool.address} className="rounded-xl border border-hairline bg-raised/60 p-4">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-medium text-ink">{pool.name}</p>
              <p className="label capitalize">{dexLabel(pool.dex)}</p>
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
              <div>
                <dt className="label">Pool size</dt>
                <dd className="num mt-1 text-ink">{formatUsd(pool.liquidityUsd)}</dd>
              </div>
              <div>
                <dt className="label">24h volume</dt>
                <dd className="num mt-1 text-muted">{formatUsd(pool.volume24hUsd)}</dd>
              </div>
              <div>
                <dt className="label">Wallets</dt>
                <dd className="num mt-1 text-muted">{formatCompact(pool.uniqueTraders24h)}</dd>
              </div>
            </dl>
            <div className="mt-3">
              <Badges pool={pool} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
