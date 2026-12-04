import { useMemo, useState } from 'react'
import { CalendarClock } from 'lucide-react'
import { ScheduleCreate } from '@/components/app/ScheduleCreate'
import { ScheduleManage } from '@/components/app/ScheduleManage'
import { WalletChip, WalletPicker } from '@/components/app/WalletPicker'
import { Sheet } from '@/components/ui/Sheet'
import { useCreateSchedule, useSchedules } from '@/hooks/useSchedule'
import { cn } from '@/lib/cn'
import { shortAddress } from '@/lib/solana'
import type { UnwindPlan } from '@/lib/types'
import { useSolanaWallet } from '@/lib/wallet'

interface Props {
  open: boolean
  onClose: () => void
  mint: string
  symbol: string
  plan: UnwindPlan | null
  priceUsd: number | null
  analyzed: string | null
  initialTab?: 'new' | 'mine'
}

export function ScheduleSheet({ open, onClose, mint, symbol, plan, priceUsd, analyzed, initialTab = 'new' }: Props) {
  const { account, canSignMessage, signMessage, signTransaction } = useSolanaWallet()
  const [tab, setTab] = useState<'new' | 'mine'>(plan ? initialTab : 'mine')

  const signers = useMemo(() => (account ? { address: account.address, canSignMessage, signMessage, signTransaction } : null), [account, canSignMessage, signMessage, signTransaction])
  const create = useCreateSchedule(signers)
  const schedules = useSchedules(signers)

  const busy = create.phase === 'working' || create.phase === 'signing' || create.phase === 'creating' || schedules.cancel.phase === 'signing' || schedules.cancel.phase === 'confirming'

  const chunks = plan?.chunks ?? []
  const totalUsd = plan ? plan.sizeUsd - plan.remainingUsd : 0
  const intervalSeconds = chunks.length > 1 ? Math.max(60, (chunks[1].afterMinutes - chunks[0].afterMinutes) * 60) : 3600

  function close() {
    if (busy) return
    create.reset()
    schedules.resetCancel()
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      title={account ? 'Schedule the sale' : 'Choose your wallet'}
      eyebrow={
        <>
          <CalendarClock className="h-3.5 w-3.5" aria-hidden />
          {account ? 'Sign once, sell over time' : 'Connect wallet'}
        </>
      }
      dismissible={!busy}
    >
      {!account ? (
        <div>
          <p className="text-[14px] leading-relaxed text-muted">
            Use a browser extension you already have. Realizable never holds your funds or your keys. You sign the deposit yourself, and Jupiter then sells each round for you.
          </p>
          <div className="mt-5">
            <WalletPicker />
          </div>
          <p className="mono mt-5 flex items-center gap-2 text-[11px] text-subtle">
            <span className="h-1.5 w-1.5 rounded-full bg-ember" aria-hidden />
            Solana mainnet only. Scheduled sales use real funds.
          </p>
        </div>
      ) : (
        <div>
          <WalletChip
            disabled={busy}
            onDisconnect={() => {
              create.reset()
              schedules.resetCancel()
            }}
          />
          {analyzed && analyzed !== account.address && (
            <p className="mb-4 rounded-lg border border-ember/30 bg-ember/[0.06] px-3 py-2.5 text-[13px] leading-relaxed text-ember">
              This wallet ({shortAddress(account.address, 4, 4)}) is not the address you analyzed. It can only schedule tokens it holds.
            </p>
          )}

          <div role="tablist" aria-label="Schedules" className="mb-5 inline-flex rounded-full border border-hairline p-1">
            {(
              [
                ['new', 'New schedule'],
                ['mine', 'My schedules'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                disabled={busy}
                onClick={() => setTab(id)}
                className={cn('min-h-[44px] rounded-full px-4 text-sm font-medium transition-colors', tab === id ? 'bg-white/[0.1] text-ink' : 'text-muted hover:text-ink')}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'new' ? (
            plan && chunks.length >= 2 ? (
              <ScheduleCreate
                flow={create}
                mint={mint}
                symbol={symbol}
                totalUsd={totalUsd}
                rounds={chunks.length}
                intervalSeconds={intervalSeconds}
                priceUsd={priceUsd}
                onSeeSchedules={() => {
                  create.reset()
                  setTab('mine')
                  void schedules.load()
                }}
              />
            ) : (
              <p className="rounded-xl border border-dashed border-white/12 px-4 py-6 text-center text-[14px] leading-relaxed text-muted">
                Build an unwind plan with at least two sales first. A scheduled sale needs two or more rounds.
              </p>
            )
          ) : (
            <ScheduleManage sch={schedules} address={account.address} mint={mint} symbol={symbol} active={tab === 'mine'} />
          )}
        </div>
      )}
    </Sheet>
  )
}
