import { useState, type FormEvent } from 'react'
import { AlertTriangle, Plus, RefreshCw, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { formatUsd } from '@/lib/format'
import { isSolanaAddress, shortAddress } from '@/lib/solana'
import { MAX_WALLETS, type SavedWallet } from '@/lib/treasury'
import type { Portfolio } from '@/lib/types'

export interface WalletStatus {
  wallet: SavedWallet
  loading: boolean
  error: string | null
  portfolio: Portfolio | null
}

interface Props {
  statuses: WalletStatus[]
  onAdd: (wallet: SavedWallet) => void
  onRemove: (address: string) => void
  onRetry: (address: string) => void
}

const FIELD =
  'min-h-[48px] w-full rounded-xl border border-white/12 bg-bg px-4 text-[15px] text-ink placeholder:text-subtle focus:border-violet-soft focus:outline-none'

export function TreasuryWallets({ statuses, onAdd, onRemove, onRetry }: Props) {
  const [address, setAddress] = useState('')
  const [label, setLabel] = useState('')
  const [error, setError] = useState<string | null>(null)
  const full = statuses.length >= MAX_WALLETS

  function submit(event: FormEvent) {
    event.preventDefault()
    const value = address.trim()
    if (!isSolanaAddress(value)) return setError('That is not a Solana address. It should be 32 to 44 letters and numbers.')
    if (statuses.some((s) => s.wallet.address === value)) return setError('That wallet is already in the list.')
    if (full) return setError(`You can combine up to ${MAX_WALLETS} wallets.`)
    onAdd({ address: value, label: label.trim().slice(0, 40) })
    setAddress('')
    setLabel('')
    setError(null)
  }

  return (
    <section aria-label="Wallets" className="rounded-2xl border border-hairline bg-raised/60 p-5 md:p-6">
      <div className="flex items-end justify-between gap-3">
        <h2 className="display text-[28px] leading-none text-ink">Wallets</h2>
        <span className="label">
          {statuses.length} of {MAX_WALLETS}
        </span>
      </div>

      <form onSubmit={submit} className="mt-5 grid gap-3 md:grid-cols-[1fr_200px_auto]" noValidate>
        <label className="block">
          <span className="sr-only">Wallet address</span>
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Wallet address"
            spellCheck={false}
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'treasury-error' : undefined}
            disabled={full}
            className={`${FIELD} mono text-[13px]`}
          />
        </label>
        <label className="block">
          <span className="sr-only">Label (optional)</span>
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label (optional)" maxLength={40} disabled={full} className={FIELD} />
        </label>
        <Button type="submit" disabled={full} className="min-h-[48px]">
          <Plus className="h-4 w-4" aria-hidden /> Add wallet
        </Button>
      </form>
      <p id="treasury-error" role="alert" className="mt-2 min-h-[20px] text-[13px] text-danger">
        {error}
      </p>

      {statuses.length === 0 ? (
        <p className="mt-2 rounded-xl border border-dashed border-white/12 px-4 py-6 text-center text-[14px] text-muted">
          Add the wallets that make up your treasury. They are saved in this browser only, as public addresses.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-hairline">
          {statuses.map(({ wallet, loading, error: loadError, portfolio }) => (
            <li key={wallet.address} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium text-ink">{wallet.label || 'Unnamed wallet'}</p>
                <p className="mono text-[12px] text-subtle">{shortAddress(wallet.address, 6, 6)}</p>
              </div>
              <div className="num text-right text-[14px]">
                {loading ? (
                  <Skeleton className="h-5 w-24" />
                ) : portfolio ? (
                  <>
                    <p className="text-ink">{formatUsd(portfolio.realizableValueUsd)}</p>
                    <p className="text-[12px] text-subtle">of {formatUsd(portfolio.paperValueUsd)} paper</p>
                  </>
                ) : (
                  <p className="flex items-center gap-1.5 text-[13px] text-ember">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden /> {loadError}
                  </p>
                )}
              </div>
              <div className="flex items-center">
                {loadError && (
                  <button
                    type="button"
                    onClick={() => onRetry(wallet.address)}
                    aria-label={`Retry ${wallet.label || shortAddress(wallet.address)}`}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted hover:text-ink"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onRemove(wallet.address)}
                  aria-label={`Remove ${wallet.label || shortAddress(wallet.address)}`}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted hover:text-ink"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
