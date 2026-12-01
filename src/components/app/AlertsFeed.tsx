import { TriangleAlert } from 'lucide-react'
import { Tag } from '@/components/ui/Tag'
import { formatUsd } from '@/lib/format'
import type { LiquidityAlert } from '@/lib/live'

function time(at: number) {
  return new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export function AlertsFeed({ alerts, live, onClear }: { alerts: LiquidityAlert[]; live: boolean; onClear: () => void }) {
  if (alerts.length === 0 && !live) return null
  return (
    <section aria-label="Liquidity alerts" className="rounded-2xl border border-hairline bg-raised/60 p-4 md:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="display text-[26px] leading-none text-ink">Alerts</h2>
        {alerts.length > 0 && (
          <button type="button" onClick={onClear} className="min-h-[44px] px-2 text-sm text-muted hover:text-ink">
            Clear
          </button>
        )}
      </div>
      <div role="log" aria-live="polite" className="mt-3">
        {alerts.length === 0 ? (
          <p className="text-[14px] leading-relaxed text-muted">
            No liquidity drops so far. An alert appears here if a token's pool liquidity falls 10% or more from its peak while you watch.
          </p>
        ) : (
          <ul className="space-y-2">
            {alerts.map((alert) => (
              <li key={alert.id} className="flex items-start gap-3 rounded-xl border border-ember/30 bg-ember/[0.06] p-3.5">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-ember" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] text-ink">
                    <span className="font-medium">{alert.symbol}</span> liquidity is down <span className="num">{alert.dropPct.toFixed(0)}%</span> from its peak this session
                  </p>
                  <p className="num mt-1 text-[12.5px] text-muted">
                    {formatUsd(alert.fromUsd)} to {formatUsd(alert.toUsd)} · {time(alert.at)}
                  </p>
                </div>
                <Tag tone="ember">{alert.level}%+</Tag>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
