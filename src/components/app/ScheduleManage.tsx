import { useEffect } from 'react'
import { CheckCircle2, ExternalLink, Loader2 } from 'lucide-react'
import { CheckList } from '@/components/app/CheckList'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { Tag } from '@/components/ui/Tag'
import type { useSchedules } from '@/hooks/useSchedule'
import { formatUsd } from '@/lib/format'
import { hasSession, type ScheduleOrder } from '@/lib/schedule'
import { shortAddress, solanaTxUrl } from '@/lib/solana'

type Schedules = ReturnType<typeof useSchedules>

const STATE_LABEL: Record<string, string> = {
  pending: 'Starting',
  active: 'Active',
  executing: 'Selling now',
  pending_withdraw: 'Withdrawing',
}

function when(value: string | null): string {
  if (!value) return 'None'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Unknown' : date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

function OrderCard({ order, mint, symbol, onCancel }: { order: ScheduleOrder; mint: string; symbol: string; onCancel: () => void }) {
  const percent = Math.round(Math.min(1, Math.max(0, order.fillPercent)) * 100)
  const withdrawing = order.displayState === 'pending_withdraw'
  return (
    <li className="rounded-xl border border-hairline bg-bg p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-medium text-ink">{order.inputMint === mint ? symbol : shortAddress(order.inputMint, 4, 4)} for USDC</p>
        <Tag tone={withdrawing ? 'ember' : 'success'}>{STATE_LABEL[order.displayState] ?? order.displayState}</Tag>
      </div>
      <div
        role="progressbar"
        aria-label="Rounds sold"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="mt-3 h-2 overflow-hidden rounded-full bg-white/[0.07]"
      >
        <div className="h-full rounded-full bg-violet-soft" style={{ width: `${percent}%` }} />
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
        <div>
          <dt className="label">Rounds sold</dt>
          <dd className="num mt-0.5 text-ink">
            {order.roundsFilled} of {order.numberOfRounds}
          </dd>
        </div>
        <div>
          <dt className="label">Next sale</dt>
          <dd className="num mt-0.5 text-ink">{withdrawing ? 'Stopped' : when(order.nextFillAt)}</dd>
        </div>
        {order.minPriceUsd !== null && (
          <div className="col-span-2">
            <dt className="label">Price floor</dt>
            <dd className="num mt-0.5 text-ink">Not below {formatUsd(order.minPriceUsd)}</dd>
          </div>
        )}
      </dl>
      <Button variant="secondary" className="mt-4" onClick={onCancel}>
        {withdrawing ? 'Finish the withdrawal' : 'Cancel and withdraw the rest'}
      </Button>
    </li>
  )
}

export function ScheduleManage({ sch, address, mint, symbol, active }: { sch: Schedules; address: string; mint: string; symbol: string; active: boolean }) {
  const { orders, loading, listError, load, cancel } = sch

  // If you are already signed in, show the list straight away. Otherwise wait for a click, because signing in asks the wallet.
  useEffect(() => {
    if (active && orders === null && !loading && hasSession(address)) void load()
  }, [active, orders, loading, address, load])

  if (cancel.phase !== 'idle' && cancel.order) {
    const blocked = !cancel.verification || cancel.verification.blocked
    const needsReview = Boolean(cancel.verification?.needsReview)
    return (
      <div>
        {cancel.phase === 'working' && (
          <div role="status" className="flex items-center gap-3 text-[14px] text-ink">
            <Loader2 className="h-5 w-5 animate-spin text-violet-soft" aria-hidden /> Preparing the withdrawal
          </div>
        )}
        {cancel.phase === 'review' && (
          <>
            <p className="text-[14px] leading-relaxed text-muted">
              Cancelling stops all future sales and returns the unsold tokens to your wallet. It cannot be undone, and rounds already sold stay sold.
            </p>
            <div className="mt-4">
              <CheckList verification={cancel.verification} heading="Checked before you sign the withdrawal" />
            </div>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <Button onClick={() => void sch.confirmCancel()} disabled={blocked}>
                Sign the withdrawal
              </Button>
              <Button variant="ghost" onClick={sch.resetCancel}>
                Go back
              </Button>
            </div>
            {needsReview && !blocked && <p className="mt-3 text-[12.5px] leading-relaxed text-ember">Some items need your review above. Read them and check the wallet screen before approving.</p>}
          </>
        )}
        {(cancel.phase === 'signing' || cancel.phase === 'confirming') && (
          <div role="status" className="flex flex-col items-center py-8 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-violet-soft" aria-hidden />
            <p className="mt-4 text-lg font-medium text-ink">{cancel.phase === 'signing' ? 'Confirm the withdrawal in your wallet' : 'Returning your tokens'}</p>
          </div>
        )}
        {cancel.phase === 'done' && (
          <div role="status" className="flex flex-col items-center py-6 text-center">
            <CheckCircle2 className="h-10 w-10 text-success" aria-hidden />
            <p className="mt-4 text-lg font-medium text-ink">Schedule cancelled</p>
            <p className="mt-2 text-[14px] text-muted">The unsold tokens are on their way back to your wallet.</p>
            {cancel.txSignature && (
              <a href={solanaTxUrl(cancel.txSignature)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 text-sm text-violet-soft hover:text-ink">
                View the withdrawal <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              </a>
            )}
            <Button variant="secondary" className="mt-4" onClick={sch.resetCancel}>
              Back to my schedules
            </Button>
          </div>
        )}
        {cancel.phase === 'error' && (
          <div>
            <p role="alert" className="rounded-xl border border-danger/30 bg-danger/[0.06] px-4 py-3 text-[14px] leading-relaxed text-danger">
              {cancel.error}
            </p>
            <div className="mt-4 flex gap-3">
              <Button variant="secondary" onClick={() => cancel.order && void sch.startCancel(cancel.order)}>
                Try again
              </Button>
              <Button variant="ghost" onClick={sch.resetCancel}>
                Back
              </Button>
            </div>
          </div>
        )}
      </div>
    )
  }

  if (loading) {
    return (
      <div role="status" aria-busy="true">
        <span className="sr-only">Loading your schedules</span>
        <Skeleton className="h-36 w-full" />
      </div>
    )
  }

  if (listError) {
    return (
      <div>
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger/[0.06] px-4 py-3 text-[14px] leading-relaxed text-danger">
          {listError}
        </p>
        <Button variant="secondary" className="mt-4" onClick={() => void load()}>
          Try again
        </Button>
      </div>
    )
  }

  if (orders === null) {
    return (
      <div>
        <p className="text-[14px] leading-relaxed text-muted">To see and cancel your schedules, prove you own this wallet by signing a short message. No funds move.</p>
        <Button className="mt-4" onClick={() => void load()}>
          Sign in to see my schedules
        </Button>
      </div>
    )
  }

  if (orders.length === 0) return <p className="rounded-xl border border-dashed border-white/12 px-4 py-8 text-center text-[14px] text-muted">No active schedules for this wallet.</p>

  return (
    <ul className="space-y-3">
      {orders.map((order) => (
        <OrderCard key={order.id} order={order} mint={mint} symbol={symbol} onCancel={() => void sch.startCancel(order)} />
      ))}
    </ul>
  )
}
