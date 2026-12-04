import { Check, Loader2, ShieldCheck, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { formatPercent, formatUsd } from '@/lib/format'
import { compareQuotes, largestGap, quoteSizes, type QuotePoint } from '@/lib/quotes'
import type { QuoteRunStatus } from '@/hooks/useJupiterQuotes'

interface Props {
  depthUsd: number
  points: QuotePoint[]
  status: QuoteRunStatus
  total: number
  message: string | null
  onRun: (sizes: number[]) => void
}

export function QuoteCheck({ depthUsd, points, status, total, message, onRun }: Props) {
  const rows = compareQuotes(points, depthUsd)
  const worst = largestGap(rows)
  const close = worst !== null && Math.abs(worst.diff) <= 2

  return (
    <div className="mt-4 rounded-xl border border-hairline bg-bg p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-[15px] font-medium text-ink">
            <ShieldCheck className="h-4 w-4 text-violet-soft" aria-hidden />
            Check against real quotes
          </p>
          <p className="mt-1 max-w-[52ch] text-[13px] leading-relaxed text-muted">
            Our curve is a model. This asks Jupiter what a real swap of four different sizes would cost, and draws the answers as diamonds. No wallet needed.
          </p>
        </div>
        <Button variant="secondary" onClick={() => onRun(quoteSizes(depthUsd))} disabled={status === 'running'}>
          {status === 'running' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
          {status === 'idle' ? 'Get quotes' : status === 'running' ? `Quote ${Math.min(points.length + 1, total)} of ${total}` : 'Run again'}
        </Button>
      </div>

      {status === 'running' && points.length === 0 && (
        <p role="status" className="mt-3 text-[13px] text-subtle">
          Asking Jupiter. Each quote takes a couple of seconds because requests are spaced out to stay under its limit.
        </p>
      )}

      {message && (
        <p role="status" className="mt-3 text-[13px] text-ember">
          {message}
        </p>
      )}

      {rows.length > 0 && (
        <>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <caption className="sr-only">Quoted price impact compared with our estimate at four sale sizes</caption>
              <thead>
                <tr className="label">
                  <th scope="col" className="py-2 pr-4 font-medium">Sale size</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Quoted</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Our estimate</th>
                  <th scope="col" className="py-2 font-medium">You would get</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const point = points.find((p) => p.sizeUsd === row.sizeUsd)
                  return (
                    <tr key={row.sizeUsd} className="border-t border-hairline">
                      <td className="num py-2.5 pr-4 text-ink">{formatUsd(row.sizeUsd)}</td>
                      <td className="num py-2.5 pr-4 text-ink">{formatPercent(row.quoted)}</td>
                      <td className="num py-2.5 pr-4 text-muted">{formatPercent(row.estimated)}</td>
                      <td className="num py-2.5 text-muted">{point ? formatUsd(point.outputUsdc) : 'n/a'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {worst && status !== 'running' && (
            <p className={cn('mt-3 flex items-start gap-2 text-[13px] leading-relaxed', close ? 'text-muted' : 'text-ember')} role="status">
              {close ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden /> : <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
              {close
                ? `Our estimate is within ${Math.abs(worst.diff).toFixed(1)} percentage points of the quotes at every size checked.`
                : `The biggest gap is ${Math.abs(worst.diff).toFixed(1)} percentage points at ${formatUsd(worst.sizeUsd)}, where the real route was ${
                    worst.diff > 0 ? 'worse' : 'better'
                  } than our estimate. Trust the quote over the curve there.`}
            </p>
          )}
        </>
      )}
    </div>
  )
}
