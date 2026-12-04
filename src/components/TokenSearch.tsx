import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { TokenLogo } from '@/components/ui/TokenLogo'
import { useDebounced } from '@/hooks/useDebounced'
import { api } from '@/lib/api'
import { cn } from '@/lib/cn'
import { formatCompact, formatUsd } from '@/lib/format'
import { isSolanaAddress, shortAddress } from '@/lib/solana'
import type { TokenMatch } from '@/lib/types'

interface SearchResponse {
  query: string
  results: TokenMatch[]
}

/** Find a token by name, symbol or address and open its exit check. */
export function TokenSearch({ autoFocus }: { autoFocus?: boolean }) {
  const navigate = useNavigate()
  const [value, setValue] = useState('')
  const term = value.trim()
  const debounced = useDebounced(term)
  const isAddress = isSolanaAddress(term)
  const enabled = !isAddress && debounced.length >= 2 && debounced === term

  const { data, isFetching, isError } = useQuery({
    queryKey: ['token-search', debounced],
    queryFn: () => api<SearchResponse>(`/search?q=${encodeURIComponent(debounced)}`),
    enabled,
    retry: false,
    staleTime: 60_000,
  })

  const open = (mint: string) => void navigate(`/app/token/${mint}`)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (isAddress) return open(term)
    const first = data?.results[0]
    if (first) open(first.mint)
  }

  return (
    <div>
      <form onSubmit={submit} noValidate>
        <label htmlFor="token-search" className="sr-only">
          Token name, symbol or address
        </label>
        <div className="flex flex-col gap-2 rounded-[28px] border border-white/12 bg-raised/80 p-2 backdrop-blur transition-colors focus-within:border-violet-soft/70 sm:flex-row sm:items-center sm:rounded-full">
          <div className="flex min-w-0 flex-1 items-center gap-2 px-4">
            <Search className="h-4 w-4 shrink-0 text-subtle" aria-hidden />
            <input
              id="token-search"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              autoFocus={autoFocus}
              autoComplete="off"
              spellCheck={false}
              placeholder="Search a token, or paste its address"
              className="min-h-[48px] min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-subtle"
            />
          </div>
          <Button type="submit" size="lg" disabled={!isAddress && !data?.results.length}>
            {isAddress ? 'Open token' : 'Check exit'}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </form>

      <div className="mt-3" aria-live="polite">
        {isAddress && (
          <p className="px-4 text-[13px] text-muted">
            Address <span className="mono">{shortAddress(term, 4, 4)}</span> looks valid. Press Open token.
          </p>
        )}

        {enabled && isFetching && (
          <div role="status" aria-busy="true" className="space-y-2">
            <span className="sr-only">Searching</span>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-[60px] rounded-xl" />
            ))}
          </div>
        )}

        {isError && <p className="px-4 text-[13px] text-danger">Search is unavailable right now. You can still paste a token address.</p>}

        {enabled && !isFetching && data && data.results.length === 0 && (
          <p className="px-4 text-[13px] text-muted">No Solana token matched &ldquo;{debounced}&rdquo;. Try the symbol, or paste the token address.</p>
        )}

        {!isAddress && data && data.results.length > 0 && enabled && !isFetching && (
          <ul className="space-y-2">
            {data.results.map((token, index) => (
              <li key={token.mint}>
                <button
                  type="button"
                  onClick={() => open(token.mint)}
                  className={cn(
                    'group flex min-h-[64px] w-full items-center gap-3 rounded-xl border bg-raised/60 px-4 text-left transition-colors hover:border-white/25 hover:bg-white/[0.04]',
                    index === 0 ? 'border-white/20' : 'border-hairline',
                  )}
                >
                  <TokenLogo src={token.imageUrl} symbol={token.symbol} className="h-9 w-9" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">
                      {token.name} <span className="mono text-[11px] font-normal text-subtle">{token.symbol}</span>
                    </span>
                    <span className="num block truncate text-[12px] text-subtle">
                      {formatUsd(token.liquidityUsd)} in its largest pool · {formatCompact(token.volume24hUsd)} traded in 24h
                    </span>
                  </span>
                  <span className="num shrink-0 text-right text-[14px] text-muted">{token.priceUsd === null ? '' : formatUsd(token.priceUsd)}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
