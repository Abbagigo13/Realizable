import { useState } from 'react'
import { CheckCircle2, ExternalLink, Loader2, Circle } from 'lucide-react'
import { CheckList } from '@/components/app/CheckList'
import { Button } from '@/components/ui/Button'
import type { CreateStep, ScheduleParams, useCreateSchedule } from '@/hooks/useSchedule'
import { cn } from '@/lib/cn'
import { formatUsd } from '@/lib/format'
import { APPROX_MIN_ROUND_USD } from '@/lib/schedule'
import { shortAddress, solanaAccountUrl, solanaTxUrl } from '@/lib/solana'

type Flow = ReturnType<typeof useCreateSchedule>

interface Props {
  flow: Flow
  mint: string
  symbol: string
  totalUsd: number
  rounds: number
  intervalSeconds: number
  priceUsd: number | null
  onSeeSchedules: () => void
}

const FLOORS = [
  { id: 'none', label: 'No floor', pct: null },
  { id: '5', label: '5% below today', pct: 5 },
  { id: '10', label: '10% below today', pct: 10 },
  { id: '20', label: '20% below today', pct: 20 },
] as const

const STEPS: Array<{ id: CreateStep; label: string }> = [
  { id: 'signin', label: 'Sign in with your wallet (a message, no funds move)' },
  { id: 'vault', label: 'Find your vault' },
  { id: 'deposit', label: 'Build and check the deposit' },
]

function every(seconds: number): string {
  if (seconds % 3600 === 0) return seconds === 3600 ? 'hour' : `${seconds / 3600} hours`
  return `${Math.round(seconds / 60)} minutes`
}

export function ScheduleCreate({ flow, mint, symbol, totalUsd, rounds, intervalSeconds, priceUsd, onSeeSchedules }: Props) {
  const [floorId, setFloorId] = useState<(typeof FLOORS)[number]['id']>('none')
  const [understood, setUnderstood] = useState(false)
  const [reviewed, setReviewed] = useState(false)
  const floorPct = FLOORS.find((f) => f.id === floorId)?.pct ?? null
  const floorUsd = floorPct !== null && priceUsd !== null ? priceUsd * (1 - floorPct / 100) : null
  const perRound = totalUsd / rounds
  const tooSmall = perRound < APPROX_MIN_ROUND_USD

  const params: ScheduleParams = { mint, totalUsd, rounds, intervalSeconds, floorUsd }
  const { phase } = flow

  if (phase === 'working') {
    return (
      <div role="status" aria-live="polite">
        <ol className="space-y-3">
          {STEPS.map((step, i) => {
            const order = STEPS.findIndex((s) => s.id === flow.step)
            const state = i < order ? 'done' : i === order ? 'active' : 'todo'
            return (
              <li key={step.id} className="flex items-center gap-3 text-[14px]">
                {state === 'done' ? (
                  <CheckCircle2 className="h-5 w-5 text-success" aria-label="Done" />
                ) : state === 'active' ? (
                  <Loader2 className="h-5 w-5 animate-spin text-violet-soft" aria-label="In progress" />
                ) : (
                  <Circle className="h-5 w-5 text-subtle" aria-label="Waiting" />
                )}
                <span className={cn(state === 'todo' ? 'text-subtle' : 'text-ink')}>{step.label}</span>
              </li>
            )
          })}
        </ol>
        {flow.step === 'signin' && <p className="mt-5 text-[13px] leading-relaxed text-muted">Check your wallet. It asks you to sign a short message that proves you own this address.</p>}
      </div>
    )
  }

  if (phase === 'signing' || phase === 'creating') {
    return (
      <div role="status" className="flex flex-col items-center py-10 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-violet-soft" aria-hidden />
        <p className="mt-5 text-lg font-medium text-ink">{phase === 'signing' ? 'Confirm the deposit in your wallet' : 'Starting your schedule'}</p>
        <p className="mt-2 max-w-[36ch] text-[14px] leading-relaxed text-muted">
          {phase === 'signing' ? 'Check the token and amount in the wallet window, then approve or decline.' : 'Your deposit is being sent. Keep this window open.'}
        </p>
      </div>
    )
  }

  if (phase === 'success' && flow.result) {
    return (
      <div role="status" className="flex flex-col items-center py-6 text-center">
        <CheckCircle2 className="h-10 w-10 text-success" aria-hidden />
        <p className="mt-4 text-lg font-medium text-ink">Schedule started</p>
        <p className="mt-2 max-w-[40ch] text-[14px] leading-relaxed text-muted">
          {rounds} sales of about {formatUsd(perRound)} each, one every {every(intervalSeconds)}. Jupiter sends each round's USDC straight to your wallet.
        </p>
        <a href={solanaTxUrl(flow.result.txSignature)} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 text-sm text-violet-soft hover:text-ink">
          View the deposit <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </a>
        <div className="mt-6 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Button onClick={onSeeSchedules}>See my schedules</Button>
        </div>
      </div>
    )
  }

  if (phase === 'error') {
    return (
      <div>
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger/[0.06] px-4 py-3 text-[14px] leading-relaxed text-danger">
          {flow.error}
        </p>
        <Button variant="secondary" className="mt-4" onClick={flow.reset}>
          Start again
        </Button>
      </div>
    )
  }

  if (phase === 'review' && flow.craft && flow.vault) {
    const blocked = !flow.verification || flow.verification.blocked
    const needsReview = Boolean(flow.verification?.needsReview)
    const deposit = Number(flow.craft.amountRaw) / 10 ** flow.craft.decimals
    return (
      <div>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-hairline bg-hairline text-[14px]">
          <div className="col-span-2 bg-bg p-4">
            <dt className="label">You deposit</dt>
            <dd className="num mt-1.5 text-xl text-ink">
              {deposit.toLocaleString('en-US', { maximumSignificantDigits: 6 })} {symbol} <span className="text-sm text-muted">(about {formatUsd(totalUsd)})</span>
            </dd>
          </div>
          <div className="bg-bg p-4">
            <dt className="label">Schedule</dt>
            <dd className="mt-1.5 text-ink">
              {rounds} sales, one every {every(intervalSeconds)}
            </dd>
          </div>
          <div className="bg-bg p-4">
            <dt className="label">Price floor</dt>
            <dd className="num mt-1.5 text-ink">{floorUsd ? `Not below ${formatUsd(floorUsd)}` : 'None'}</dd>
          </div>
          <div className="col-span-2 bg-bg p-4">
            <dt className="label">Held in your vault until each round runs</dt>
            <dd className="mono mt-1.5 flex flex-wrap items-center gap-x-3 text-[12px] text-ink">
              {shortAddress(flow.vault.vaultPubkey, 8, 8)}
              <a href={solanaAccountUrl(flow.vault.vaultPubkey)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1 text-violet-soft hover:text-ink">
                View on Solscan <ExternalLink className="h-3 w-3" aria-hidden />
              </a>
            </dd>
          </div>
        </dl>
        <div className="mt-5">
          <CheckList verification={flow.verification} heading="Checked before you sign the deposit" />
        </div>
        {needsReview && !blocked && (
          <label className="mt-4 flex cursor-pointer items-start gap-3 text-[13px] leading-relaxed text-muted">
            <input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[#8B3DFF]" />
            <span>I have read the items marked for review above.</span>
          </label>
        )}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <Button onClick={() => void flow.confirm()} disabled={blocked || (needsReview && !reviewed)}>
            Sign the deposit and start
          </Button>
          <Button variant="ghost" onClick={flow.reset}>
            Cancel
          </Button>
        </div>
      </div>
    )
  }

  // Idle: choose settings and agree to how it works before anything is asked of the wallet.
  return (
    <div>
      <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-hairline bg-hairline">
        <div className="bg-bg p-3.5">
          <dt className="label">Total</dt>
          <dd className="num mt-1.5 text-[15px] text-ink">{formatUsd(totalUsd)}</dd>
        </div>
        <div className="bg-bg p-3.5">
          <dt className="label">Rounds</dt>
          <dd className="num mt-1.5 text-[15px] text-ink">{rounds}</dd>
        </div>
        <div className="bg-bg p-3.5">
          <dt className="label">Each</dt>
          <dd className="num mt-1.5 text-[15px] text-ink">{formatUsd(perRound)}</dd>
        </div>
      </dl>
      <p className="mt-3 text-[13px] leading-relaxed text-muted">
        One sale of {symbol} for USDC every {every(intervalSeconds)}. Rounds are equal, so each is the plan's average step.
      </p>
      {tooSmall && (
        <p role="alert" className="mt-3 rounded-lg border border-ember/30 bg-ember/[0.06] px-3 py-2.5 text-[13px] leading-relaxed text-ember">
          Each round would be about {formatUsd(perRound)}. Jupiter currently needs at least about {formatUsd(APPROX_MIN_ROUND_USD)} per round, so it may refuse this. Try a larger size.
        </p>
      )}

      <fieldset className="mt-5">
        <legend className="label">Price floor (optional)</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {FLOORS.map((f) => (
            <label
              key={f.id}
              className={cn(
                'flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border px-3 text-[13px] transition-colors',
                floorId === f.id ? 'border-violet-soft bg-white/[0.05] text-ink' : 'border-hairline text-muted hover:border-white/25',
                f.pct !== null && priceUsd === null && 'cursor-not-allowed opacity-40',
              )}
            >
              <input type="radio" name="floor" className="accent-[#8B3DFF]" checked={floorId === f.id} disabled={f.pct !== null && priceUsd === null} onChange={() => setFloorId(f.id)} />
              {f.label}
            </label>
          ))}
        </div>
        <p className="mt-2 text-[12.5px] leading-relaxed text-subtle">A round only sells while Jupiter's price for the token is at or above the floor. In a sharp fall, rounds wait and your exit slows down.</p>
      </fieldset>

      <div className="mt-5 rounded-xl border border-ember/30 bg-ember/[0.05] p-4">
        <p className="text-[14px] font-medium text-ink">How this differs from selling now</p>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed text-muted">
          <li>Your tokens move into a vault that Jupiter manages, away from your wallet, until each round sells. You can cancel to get the unsold part back.</li>
          <li>Jupiter's keeper picks the slippage for every round. You cannot cap it, so a round can sell at a worse price than our estimate.</li>
          <li>It runs on Solana mainnet with real funds. A round that has sold cannot be undone.</li>
          <li>Realizable never holds your funds or keys. Jupiter holds the vault, and each deposit is checked in your browser first.</li>
        </ul>
        <label className="mt-3 flex cursor-pointer items-start gap-3 text-[13px] leading-relaxed text-ink">
          <input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[#8B3DFF]" />
          <span>I understand this puts my tokens in a vault that Jupiter manages, and that I cannot set slippage.</span>
        </label>
      </div>

      <Button className="mt-5 w-full sm:w-auto" disabled={!understood || rounds < 2} onClick={() => void flow.prepare(params)}>
        Sign in and prepare the deposit
      </Button>
      <p className="mt-3 text-[12.5px] leading-relaxed text-subtle">First you sign a short message to prove you own the wallet. No funds move until you approve the deposit in the next step.</p>
    </div>
  )
}
