import { ChevronRight, Loader2, LogOut } from 'lucide-react'
import { shortAddress } from '@/lib/solana'
import { useSolanaWallet } from '@/lib/wallet'

/** The detected browser wallets, or a plain explanation when there are none. */
export function WalletPicker() {
  const { wallets, connecting, connect } = useSolanaWallet()

  async function pick(item: (typeof wallets)[number]) {
    try {
      await connect(item)
    } catch {
      // The wallet window was closed or declined. The list stays so the user can try again.
    }
  }

  if (wallets.length === 0) {
    return (
      <p role="status" className="rounded-xl border border-hairline bg-bg p-4 text-[14px] leading-relaxed text-muted">
        No Solana wallet was found in this browser. Install Phantom, Solflare or Backpack, then reload. Wallet extensions may not load inside the Arc Studio preview, so if you do not see yours,
        open the deployed app in a normal tab.
      </p>
    )
  }
  return (
    <ul className="space-y-2.5">
      {wallets.map((item) => (
        <li key={item.name}>
          <button
            type="button"
            disabled={connecting}
            onClick={() => void pick(item)}
            className="group flex min-h-[68px] w-full items-center gap-4 rounded-xl border border-hairline bg-bg px-4 text-left transition-colors hover:border-white/25 hover:bg-white/[0.04] disabled:opacity-50"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-hairline bg-raised">
              <img src={item.icon} alt="" className="h-7 w-7 rounded-md" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-ink">{item.name}</span>
              <span className="mono mt-0.5 block text-[11px] text-subtle">Browser extension</span>
            </span>
            {connecting ? <Loader2 className="h-4 w-4 animate-spin text-subtle" aria-hidden /> : <ChevronRight className="h-4 w-4 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />}
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Who is connected, with a way to disconnect. */
export function WalletChip({ disabled, onDisconnect }: { disabled?: boolean; onDisconnect?: () => void }) {
  const { wallet, account, disconnect } = useSolanaWallet()
  if (!account) return null
  return (
    <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-hairline bg-bg px-3 py-2">
      <p className="mono min-w-0 truncate text-[12px] text-muted">
        {wallet?.name} · {shortAddress(account.address, 4, 4)}
      </p>
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          onDisconnect?.()
          void disconnect()
        }}
        className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-[12px] text-muted hover:text-ink disabled:opacity-40"
      >
        <LogOut className="h-3.5 w-3.5" aria-hidden />
        Disconnect
      </button>
    </div>
  )
}
