import { useEffect, useState } from 'react'
import { ArrowDown, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { formatPercent, formatUsd } from '@/lib/format'
import { QUOTE_TTL_MS, ROUTER_LABEL, type SwapOrder } from '@/lib/swap'

interface Props {
  order: SwapOrder
  symbol: string
  limitPct: number
  busy: boolean
  onConfirm: () => void
  onRefresh: () => void
}

const tokens = (value: number) => value.toLocaleString('en-US', { maximumSignificantDigits: 6 })

function Row({ label, children, tone }: { label: string; children: React.ReactNode; tone?: 'ember' }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-hairline py-3 first:border-t-0">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className={cn('num text-right text-[14px]', tone === 'ember' ? 'text-ember' : 'text-ink')}>{children}</dd>
    </div>
  )
}

export function SwapQuote({ order, symbol, limitPct, busy, onConfirm, onRefresh }: Props) {
  const [now, setNow] = useState(() => Date.now())
  const [understood, setUnderstood] = useState(false)

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const remaining = Math.max(0, Math.ceil((QUOTE_TTL_MS - (now - order.fetchedAt)) / 1000))
  const expired = remaining === 0
  const impact = order.priceImpactPct
  const overLimit = impact !== null && impact > limitPct
  const shortfall = order.sizeUsd > 0 ? (1 - order.outputUsdc / order.sizeUsd) * 100 : 0

  return (
    <div>
      <div className="rounded-2xl border border-hairline bg-bg p-4">
        <p className="label">You sell</p>
        <p className="num mt-1 text-2xl text-ink">
          {tokens(order.inputAmount)} <span className="text-base text-muted">{symbol}</span>
        </p>
        <p className="num text-[13px] text-subtle">about {formatUsd(order.sizeUsd)} at the pool price</p>
        <div className="my-3 flex items-center gap-3" aria-hidden>
          <span className="h-px flex-1 bg-hairline" />
          <ArrowDown className="h-4 w-4 text-violet-soft" />
          <span className="h-px flex-1 bg-hairline" />
        </div>
        <p className="label">You receive, quoted</p>
        <p className="num mt-1 text-2xl text-ink">
          {order.outputUsdc.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="text-base text-muted">USDC</span>
        </p>
      </div>

      <dl className="mt-4">
        <Row label="Price impact, quoted" tone={overLimit ? 'ember' : undefined}>
          {impact === null ? 'Unavailable' : formatPercent(impact)}
        </Row>
        <Row label="Price impact, our estimate">{order.estimate.impactPct === null ? 'Unavailable' : formatPercent(order.estimate.impactPct)}</Row>
        <Row label="Slippage allowed">{order.slippageBps === null ? 'Set by the router' : formatPercent(order.slippageBps / 100)}</Row>
        <Row label="Swap fee">{order.feeBps === null ? 'Unavailable' : formatPercent(order.feeBps / 100)}</Row>
        <Row label="Route">{ROUTER_LABEL[order.router] ?? order.router}</Row>
      </dl>

      {(overLimit || shortfall > 5) && (
        <p role="status" className="mt-3 flex items-start gap-2 rounded-lg border border-ember/30 bg-ember/[0.06] px-3 py-2.5 text-[13px] leading-relaxed text-ember">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {overLimit
            ? `The quoted impact is above your ${limitPct}% limit. Consider a smaller sale.`
            : `You would receive about ${shortfall.toFixed(0)}% less than the sale value. Check the price before you sign.`}
        </p>
      )}

      <label className="mt-5 flex cursor-pointer items-start gap-3 text-[13px] leading-relaxed text-muted">
        <input
          type="checkbox"
          checked={understood}
          onChange={(event) => setUnderstood(event.target.checked)}
          className="mt-1 h-5 w-5 shrink-0 accent-[#8B3DFF]"
        />
        <span>This swaps real tokens on Solana mainnet. Once sent, it cannot be undone.</span>
      </label>

      {expired ? (
        <Button size="lg" className="mt-5 w-full" variant="secondary" onClick={onRefresh} disabled={busy}>
          Quote expired. Get a new one
        </Button>
      ) : (
        <Button size="lg" className="mt-5 w-full" onClick={onConfirm} disabled={!understood || busy}>
          Review and sign in wallet
        </Button>
      )}
      <p className="num mt-3 text-center text-[12px] text-subtle" aria-live="off">
        {expired ? 'Prices move, so quotes only last a short time.' : `Quote is good for about ${remaining}s`}
      </p>
    </div>
  )
}
