import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { ApiErrorCard } from '@/components/app/ApiErrorCard'
import { AppHeader } from '@/components/app/AppHeader'
import { PoolsList } from '@/components/app/PoolsList'
import { SizePanel, LIMIT_OPTIONS } from '@/components/app/SizePanel'
import { StateCard } from '@/components/app/StateCard'
import { ShareMenu } from '@/components/app/ShareMenu'
import { StickySummary } from '@/components/app/StickySummary'
import { StockCompare } from '@/components/app/StockCompare'
import { TokenSummary } from '@/components/app/TokenSummary'
import { UnwindPlanner } from '@/components/app/UnwindPlanner'
import { ButtonLink } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { tokenCard, tokenSummary } from '@/lib/shareCard'
import { useInView } from '@/hooks/useInView'
import { useTokenReport } from '@/hooks/useTokenReport'
import { formatPercent, formatUsd } from '@/lib/format'
import { isSolanaAddress } from '@/lib/solana'
import { impactPct, realizableUsd, safeSizeUsd } from '@/lib/impact'
import type { TokenReport } from '@/lib/types'

const positive = (value: string | null): number | null => {
  const n = Number(value)
  return value !== null && Number.isFinite(n) && n > 0 ? n : null
}

function Loading() {
  return (
    <div role="status" aria-busy="true" className="grid gap-6 lg:grid-cols-[400px_1fr]">
      <span className="sr-only">Reading pools for this token</span>
      <div className="rounded-2xl border border-hairline bg-raised/70 p-6">
        <Skeleton className="h-12 w-12 rounded-full" />
        <Skeleton className="mt-5 h-10 w-40" />
        <Skeleton className="mt-8 h-40 w-full" />
      </div>
      <div className="space-y-6">
        <Skeleton className="h-[420px] w-full rounded-2xl" />
        <Skeleton className="h-44 w-full rounded-2xl" />
      </div>
    </div>
  )
}

function Body({ report, wallet }: { report: TokenReport; wallet: string | null }) {
  const [params] = useSearchParams()
  const initialLimit = positive(params.get('limit'))
  const [limitPct, setLimitPct] = useState(initialLimit !== null && LIMIT_OPTIONS.includes(initialLimit) ? initialLimit : report.limitPct)
  const [sizeUsd, setSizeUsd] = useState(() => positive(params.get('size')) ?? Math.max(1, Math.round(safeSizeUsd(report.totalLiquidityUsd, limitPct))))

  // Keep the size and limit in the address bar so the view can be shared.
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = new URLSearchParams(window.location.search)
      next.set('size', String(Math.round(sizeUsd * 100) / 100))
      next.set('limit', String(limitPct))
      window.history.replaceState(window.history.state, '', `${window.location.pathname}?${next.toString()}`)
    }, 300)
    return () => clearTimeout(timer)
  }, [sizeUsd, limitPct])

  const [summaryRef, summaryInView] = useInView<HTMLDivElement>()

  if (report.totalLiquidityUsd <= 0) {
    return (
      <StateCard
        title="No tradable pool"
        body="Coingecko API lists no pools for this token, so there is no price impact to estimate. It is shown as unavailable, not as zero."
        actions={<ButtonLink to={wallet ? `/app/wallet/${wallet}` : '/app'}>Go back</ButtonLink>}
      />
    )
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[400px_1fr] lg:items-start">
      <StickySummary
        visible={!summaryInView}
        title={report.symbol ?? 'Token'}
        items={[
          { label: 'You get', value: formatUsd(realizableUsd(sizeUsd, report.totalLiquidityUsd)) },
          { label: 'Impact', value: formatPercent(impactPct(sizeUsd, report.totalLiquidityUsd)), tone: impactPct(sizeUsd, report.totalLiquidityUsd) > limitPct ? 'ember' : 'ink' },
        ]}
      />
      <div ref={summaryRef} className="space-y-4 lg:sticky lg:top-24">
        <TokenSummary report={report} />
        <ShareMenu
          path={`/app/token/${report.mint}?size=${Math.round(sizeUsd)}&limit=${limitPct}`}
          summary={tokenSummary(report, sizeUsd)}
          fileName={`realizable-${report.symbol ?? report.mint.slice(0, 6)}`}
          card={() => tokenCard(report, sizeUsd, limitPct)}
        />
      </div>
      <div className="min-w-0 space-y-10">
        <SizePanel mint={report.mint} liquidityUsd={report.totalLiquidityUsd} sizeUsd={sizeUsd} limitPct={limitPct} onSize={setSizeUsd} onLimit={setLimitPct} />
        {report.tokenizedStock && <StockCompare mint={report.mint} limitPct={limitPct} />}
        <UnwindPlanner mint={report.mint} symbol={report.symbol ?? 'token'} liquidityUsd={report.totalLiquidityUsd} sizeUsd={sizeUsd} limitPct={limitPct} priceUsd={report.priceUsd} analyzed={wallet} />
        <PoolsList pools={report.pools} totalLiquidityUsd={report.poolsTvlUsd} />
      </div>
    </div>
  )
}

function Loader({ mint, wallet }: { mint: string; wallet: string | null }) {
  const { data, error, isLoading, isFetching, refetch } = useTokenReport(mint)
  if (isLoading) return <Loading />
  if (error || !data) {
    return (
      <ApiErrorCard
        error={error}
        onRetry={() => void refetch()}
        retrying={isFetching}
        notFoundTitle="Token not found"
        notFoundBody="Coingecko API has no data for this token address."
        backTo={wallet ? `/app/wallet/${wallet}` : '/app'}
      />
    )
  }
  return <Body report={data} wallet={wallet} />
}

export default function Token() {
  const { mint = '' } = useParams()
  const [params] = useSearchParams()
  const walletParam = params.get('wallet')
  const wallet = walletParam && isSolanaAddress(walletParam) ? walletParam : null

  return (
    <>
      <AppHeader address={wallet ?? undefined} />
      <main id="main" className="mx-auto max-w-[1200px] px-5 pb-24 pt-6 md:px-8 md:pt-10">
        <Link
          to={wallet ? `/app/wallet/${wallet}` : '/app'}
          className="mb-6 inline-flex min-h-[44px] items-center gap-2 text-sm text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {wallet ? 'Back to holdings' : 'Back'}
        </Link>
        {isSolanaAddress(mint) ? (
          <Loader mint={mint} wallet={wallet} />
        ) : (
          <StateCard tone="danger" title="Not a token address" body="The token address in this link is not valid." actions={<ButtonLink to="/app">Enter an address</ButtonLink>} />
        )}
        <p className="mt-10 text-center text-[12px] text-subtle">
          Data by{' '}
          <a href="https://www.coingecko.com/en/api" target="_blank" rel="noopener noreferrer" className="text-muted underline decoration-white/20 underline-offset-4 hover:text-ink">
            Coingecko API
          </a>
          . Estimates only, before fees.
        </p>
      </main>
    </>
  )
}
