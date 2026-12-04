import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Wordmark } from '@/components/Wordmark'
import { shortAddress } from '@/lib/solana'

export function AppHeader({ address }: { address?: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    if (!address) return
    try {
      await navigator.clipboard.writeText(address)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-bg/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-3 px-5 md:px-8">
        <Wordmark />
        <div className="flex items-center gap-2">
          {address && (
            <button
              type="button"
              onClick={() => void copy()}
              aria-label={copied ? 'Address copied' : 'Copy address'}
              className="mono inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/12 px-4 text-[12px] text-ink transition-colors hover:border-white/30"
            >
              {shortAddress(address, 4, 4)}
              {copied ? <Check className="h-3.5 w-3.5 text-success" aria-hidden /> : <Copy className="h-3.5 w-3.5 text-subtle" aria-hidden />}
            </button>
          )}
          <Link to="/app/treasury" className="hidden min-h-[44px] items-center rounded-full px-3 text-sm text-muted transition-colors hover:text-ink sm:inline-flex">
            Treasury
          </Link>
          <Link to="/docs" className="hidden min-h-[44px] items-center rounded-full px-3 text-sm text-muted transition-colors hover:text-ink sm:inline-flex">
            Docs
          </Link>
        </div>
      </div>
    </header>
  )
}
