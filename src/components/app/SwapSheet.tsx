import { useEffect, useRef } from 'react'
import { CheckCircle2, ChevronRight, ExternalLink, Loader2, LogOut, TriangleAlert, Wallet } from 'lucide-react'
import { SwapQuote } from '@/components/app/SwapQuote'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { Skeleton } from '@/components/ui/Skeleton'
import { useSwapFlow } from '@/hooks/useSwapFlow'
import { formatUsd } from '@/lib/format'
import { shortAddress, solanaTxUrl } from '@/lib/solana'
import { useSolanaWallet } from '@/lib/wallet'

interface Props {
  open: boolean
  onClose: () => void
  mint: string
  symbol: string
  sizeUsd: number
  limitPct: number
  /** The address whose holdings were analyzed, if any. Used to warn when another wallet is connected. */
  analyzed: string | null
  onSold?: (signature: string) => void
}

export function SwapSheet({ open, onClose, mint, symbol, sizeUsd, limitPct, analyzed, onSold }: Props) {
  const { wallets, wallet, account, connecting, connect, disconnect, signTransaction } = useSolanaWallet()
  const flow = useSwapFlow(signTransaction)
  const reported = useRef<string | null>(null)
  const inFlight = flow.phase === 'signing' || flow.phase === 'sending'

  // Build a quote as soon as a wallet is connected.
  useEffect(() => {
    if (open && account && flow.phase === 'idle') void flow.quote(mint, account.address, sizeUsd)
  }, [open, account, flow, mint, sizeUsd])

  useEffect(() => {
    const signature = flow.result?.signature
    if (flow.phase === 'success' && signature && reported.current !== signature) {
      reported.current = signature
      onSold?.(signature)
    }
  }, [flow.phase, flow.result, onSold])

  function close() {
    if (inFlight) return
    flow.reset()
    onClose()
  }

  async function pick(next: (typeof wallets)[number]) {
    try {
      await connect(next)
    } catch {
      // The wallet window was closed or declined. The list stays so the user can try again.
    }
  }

  const refresh = () => account && void flow.quote(mint, account.address, sizeUsd)

  return (
    <Sheet
      open={open}
      onClose={close}
      title={account ? `Sell ${symbol}` : 'Choose your wallet'}
      eyebrow={
        <>
          <Wallet className="h-3.5 w-3.5" aria-hidden />
          {account ? 'Swap to USDC' : 'Connect wallet'}
        </>
      }
      dismissible={!inFlight}
    >
      {!account ? (
        <div>
          <p className="text-[14px] leading-relaxed text-muted">
            Use a browser extension you already have. You will sell about {formatUsd(sizeUsd)} of {symbol} for USDC, and you review and sign in the wallet.
            Realizable never holds your funds or your keys.
          </p>
          {wallets.length === 0 ? (
            <p role="status" className="mt-5 rounded-xl border border-hairline bg-bg p-4 text-[14px] leading-relaxed text-muted">
              No Solana wallet was found in this browser. Install Phantom, Solflare or Backpack, then reload. Wallet extensions may not load inside the
              Arc Studio preview, so if you do not see yours, open the deployed app in a normal tab.
            </p>
          ) : (
            <ul className="mt-5 space-y-2.5">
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
                    {connecting ? (
                      <Loader2 className="h-4 w-4 animate-spin text-subtle" aria-hidden />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mono mt-5 flex items-center gap-2 text-[11px] text-subtle">
            <span className="h-1.5 w-1.5 rounded-full bg-ember" aria-hidden />
            Solana mainnet only. Swaps use real funds, so review every transaction.
          </p>
        </div>
      ) : (
        <div>
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-hairline bg-bg px-3 py-2">
            <p className="mono min-w-0 truncate text-[12px] text-muted">
              {wallet?.name} · {shortAddress(account.address, 4, 4)}
            </p>
            <button
              type="button"
              onClick={() => {
                flow.reset()
                void disconnect()
              }}
              disabled={inFlight}
              className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-[12px] text-muted hover:text-ink disabled:opacity-40"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden />
              Disconnect
            </button>
          </div>

          {analyzed && analyzed !== account.address && flow.phase !== 'success' && (
            <p className="mb-4 rounded-lg border border-ember/30 bg-ember/[0.06] px-3 py-2.5 text-[13px] leading-relaxed text-ember">
              This wallet is not the address you analyzed. You can only sell tokens that the connected wallet holds.
            </p>
          )}

          {flow.phase === 'quoting' && (
            <div role="status" aria-busy="true">
              <span className="sr-only">Getting a quote</span>
              <Skeleton className="h-44 w-full rounded-2xl" />
              <Skeleton className="mt-4 h-24 w-full" />
            </div>
          )}

          {flow.phase === 'ready' && flow.order && (
            <SwapQuote
              order={flow.order}
              verification={flow.verification}
              symbol={symbol}
              limitPct={limitPct}
              busy={false}
              onConfirm={() => void flow.confirm(flow.order!, flow.verification)}
              onRefresh={refresh}
            />
          )}

          {inFlight && (
            <div role="status" className="flex flex-col items-center py-10 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-violet-soft" aria-hidden />
              <p className="mt-5 text-lg font-medium text-ink">{flow.phase === 'signing' ? 'Confirm in your wallet' : 'Sending to Solana'}</p>
              <p className="mt-2 max-w-[34ch] text-[14px] leading-relaxed text-muted">
                {flow.phase === 'signing'
                  ? 'Check the amounts in the wallet window, then approve or decline.'
                  : 'Your signed swap is being submitted. Keep this window open.'}
              </p>
            </div>
          )}

          {flow.phase === 'success' && (
            <div role="status" className="flex flex-col items-center py-6 text-center">
              <CheckCircle2 className="h-10 w-10 text-success" aria-hidden />
              <p className="display mt-4 text-[32px] leading-none text-ink">Swap complete</p>
              <p className="num mt-3 text-[15px] text-muted">
                {flow.result?.receivedUsdc != null
                  ? `You received ${flow.result.receivedUsdc.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDC.`
                  : 'The swap went through. Check your wallet for the exact amount.'}
              </p>
              {flow.result?.signature && (
                <a
                  href={solanaTxUrl(flow.result.signature)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex min-h-[44px] items-center gap-2 text-sm text-violet-soft underline underline-offset-4"
                >
                  View on Solscan
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                </a>
              )}
              <Button className="mt-6 w-full" size="lg" onClick={close}>
                Done
              </Button>
            </div>
          )}

          {flow.phase === 'error' && flow.error && (
            <div role="alert" className="py-4">
              <p className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/[0.06] p-4 text-[14px] leading-relaxed text-danger">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                {flow.error.message}
              </p>
              {flow.result?.signature && (
                <a href={solanaTxUrl(flow.result.signature)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-[44px] items-center gap-2 text-sm text-violet-soft underline underline-offset-4">
                  View attempt on Solscan
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                </a>
              )}
              <Button className="mt-4 w-full" size="lg" variant="secondary" onClick={refresh}>
                Get a new quote
              </Button>
            </div>
          )}
        </div>
      )}
    </Sheet>
  )
}
