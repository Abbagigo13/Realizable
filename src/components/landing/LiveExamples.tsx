import { useQuery } from '@tanstack/react-query'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Sparkline } from '@/components/charts/Sparkline'
import { Section } from '@/components/landing/Section'
import { Change } from '@/components/ui/Change'
import { Reveal } from '@/components/ui/Reveal'
import { Skeleton } from '@/components/ui/Skeleton'
import { Tag } from '@/components/ui/Tag'
import { TokenLogo } from '@/components/ui/TokenLogo'
import { api } from '@/lib/api'
import { formatPercent, formatUsd } from '@/lib/format'
import { shortAddress } from '@/lib/solana'
import type { ExampleStock, Examples, Holding, Portfolio } from '@/lib/types'

function Row({ holding }: { holding: Holding }) {
  const note = holding.tokenizedStock
    ? 'Tokenized stock'
    : holding.flags.includes('low_liquidity')
      ? 'Low liquidity'
      : holding.flags.includes('concentrated_holders')
        ? 'Concentrated holders'
        : holding.symbol === 'SOL'
          ? 'Native coin'
          : 'Token'
  return (
    <li className="flex items-center gap-3 border-t border-hairline py-3.5 first:border-t-0">
      <TokenLogo src={holding.logoUrl} symbol={holding.symbol} className="h-10 w-10" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-ink">{holding.name ?? holding.symbol}</p>
        <p className="mono truncate text-[11px] text-subtle">
          {holding.symbol} · {note}
        </p>
      </div>
      <Sparkline data={holding.history} width={64} height={24} className="hidden sm:block" />
      <div className="text-right">
        <p className="num text-[15px] text-ink">{holding.realizableValueUsd === null ? 'n/a' : formatUsd(holding.realizableValueUsd)}</p>
        <Change value={holding.change24hPct} className="text-[12px]" />
      </div>
    </li>
  )
}

function WalletCard({ wallet, address }: { wallet: Portfolio; address: string }) {
  return (
    <article className="flex h-full flex-col rounded-2xl border border-hairline bg-raised/60 p-5 md:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="mono text-[12px] text-muted">
          {shortAddress(address, 4, 4)} · Solana
        </p>
        <Tag tone="success">Live</Tag>
      </div>
      <p className="label mt-5">Realizable value</p>
      <p className="display num mt-1 text-[44px] leading-none text-ink md:text-[52px]">{formatUsd(wallet.realizableValueUsd)}</p>
      <p className="num mt-2 text-[13px] text-muted">
        Paper {formatUsd(wallet.paperValueUsd)} · <span className="text-ember">gap {formatUsd(wallet.gapUsd)}</span> ({formatPercent((wallet.gapUsd / Math.max(wallet.paperValueUsd, 1)) * 100)})
      </p>
      <ul className="mt-5">
        {wallet.holdings.map((holding) => (
          <Row key={holding.mint} holding={holding} />
        ))}
      </ul>
      <p className="mt-2 text-[12px] text-subtle">Largest holdings of a public address. Values are estimates.</p>
      <div className="flex-1" />
      <Link to={`/app/wallet/${address}`} className="mt-5 inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-violet-soft transition-colors hover:text-ink">
        Open this address
        <ArrowRight className="h-4 w-4" aria-hidden />
      </Link>
    </article>
  )
}

function StockCard({ stock }: { stock: ExampleStock }) {
  return (
    <article className="flex h-full flex-col rounded-2xl border border-hairline bg-raised/60 p-5 md:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="mono text-[12px] text-muted">Tokenized stock · Solana</p>
        <Tag tone="success">Live</Tag>
      </div>
      <div className="mt-5 flex items-center gap-3">
        <TokenLogo src={stock.imageUrl} symbol={stock.symbol} className="h-12 w-12" />
        <div className="min-w-0">
          <p className="truncate text-lg font-medium text-ink">{stock.name}</p>
          <p className="mono text-[11px] text-subtle">{stock.symbol}</p>
        </div>
        <div className="ml-auto text-right">
          <p className="display num text-[32px] leading-none text-ink">{stock.priceUsd === null ? 'n/a' : formatUsd(stock.priceUsd)}</p>
          <Change value={stock.change24hPct} className="mt-1 text-[12px]" />
        </div>
      </div>
      <div className="mt-5 rounded-xl border border-hairline bg-bg p-3">
        <p className="label mb-2">Price, 7 days</p>
        <Sparkline data={stock.history} width={320} height={96} className="h-24 w-full" />
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-hairline bg-hairline">
        <div className="bg-bg p-3.5">
          <dt className="label">Token in pools</dt>
          <dd className="num mt-1.5 text-[17px] text-ink">{stock.depthUsd === null ? 'n/a' : formatUsd(stock.depthUsd)}</dd>
        </div>
        <div className="bg-bg p-3.5">
          <dt className="label">Safe size at {stock.limitPct}%</dt>
          <dd className="num mt-1.5 text-[17px] text-violet-soft">{stock.safeSizeUsd === null ? 'n/a' : formatUsd(stock.safeSizeUsd)}</dd>
        </div>
      </dl>
      <div className="mt-4 flex flex-wrap gap-2">
        {stock.concentratedHolders && <Tag tone="ember">Concentrated holders</Tag>}
        {stock.washVolumeSuspected && <Tag tone="ember">Wash volume suspected</Tag>}
        {!stock.concentratedHolders && !stock.washVolumeSuspected && <Tag tone="success">No flags</Tag>}
      </div>
      <div className="flex-1" />
      <Link to={`/app/token/${stock.mint}`} className="mt-5 inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-violet-soft transition-colors hover:text-ink">
        Check how much you could sell
        <ArrowRight className="h-4 w-4" aria-hidden />
      </Link>
    </article>
  )
}

function Loading() {
  return (
    <div className="grid gap-4 lg:grid-cols-2" role="status" aria-busy="true">
      <span className="sr-only">Loading live examples</span>
      <Skeleton className="h-[460px] rounded-2xl" />
      <Skeleton className="h-[460px] rounded-2xl" />
    </div>
  )
}

export function LiveExamples() {
  const { data, isLoading, isError } = useQuery({ queryKey: ['examples'], queryFn: () => api<Examples>('/example'), retry: false, staleTime: 5 * 60_000 })

  // If the server or Coingecko is unreachable, skip the section instead of showing something made up.
  if (isError || (!isLoading && !data?.wallet && !data?.stock)) return null

  return (
    <Section
      id="examples"
      label="Live examples"
      title="Real data, right now."
      intro="A public address and a tokenized stock, pulled live from Coingecko API. Open either one to explore it, or paste your own address above."
    >
      {isLoading || !data ? (
        <Loading />
      ) : (
        <Reveal>
          <div className="grid gap-4 lg:grid-cols-2">
            {data.wallet && <WalletCard wallet={data.wallet} address={data.address} />}
            {data.stock && <StockCard stock={data.stock} />}
          </div>
        </Reveal>
      )}
    </Section>
  )
}
