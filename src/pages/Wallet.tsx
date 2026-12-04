import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { AppHeader } from '@/components/app/AppHeader'
import { AlertsFeed } from '@/components/app/AlertsFeed'
import { HeroValue } from '@/components/app/HeroValue'
import { Holdings } from '@/components/app/Holdings'
import { LiveBar } from '@/components/app/LiveBar'
import { ShareMenu } from '@/components/app/ShareMenu'
import { StickySummary } from '@/components/app/StickySummary'
import { PortfolioSkeleton } from '@/components/app/PortfolioSkeleton'
import { StateCard } from '@/components/app/StateCard'
import { ApiErrorCard } from '@/components/app/ApiErrorCard'
import { ButtonLink } from '@/components/ui/Button'
import { useInView } from '@/hooks/useInView'
import { useLiveWatch } from '@/hooks/useLiveWatch'
import { formatUsd } from '@/lib/format'
import { usePortfolio } from '@/hooks/usePortfolio'
import { applyTicks, streamMint, watchList } from '@/lib/live'
import { setLastAddress } from '@/lib/lastAddress'
import { walletCard, walletSummary } from '@/lib/shareCard'
import { isSolanaAddress, shortAddress } from '@/lib/solana'

const ATTRIBUTION = (
  <p className="mt-10 text-center text-[12px] text-subtle">
    Data by{' '}
    <a href="https://www.coingecko.com/en/api" target="_blank" rel="noopener noreferrer" className="text-muted underline decoration-white/20 underline-offset-4 hover:text-ink">
      Coingecko API
    </a>
    . Realizable values are estimates.
  </p>
)

import type { Portfolio } from '@/lib/types'

function Body({ address }: { address: string }) {
  const { data, error, isLoading, isFetching, refetch } = usePortfolio(address)

  if (isLoading) return <PortfolioSkeleton />

  if (error) return <ApiErrorCard error={error} onRetry={() => void refetch()} retrying={isFetching} notFoundTitle="No tokens found" notFoundBody="This address has no SPL token accounts, or they hold nothing. Check the address or try another." />

  if (!data || data.holdings.length === 0) {
    return (
      <StateCard
        title="Nothing to price"
        body="This address holds no tokens we could price."
        actions={<ButtonLink to="/app">Try another address</ButtonLink>}
      />
    )
  }

  return <Results portfolio={data} address={address} />
}

const WATCH_MAX = 5

function Results({ portfolio, address }: { portfolio: Portfolio; address: string }) {
  const [watching, setWatching] = useState(false)
  const [session, setSession] = useState(0)

  const watch = useMemo(() => watchList(portfolio.holdings, WATCH_MAX), [portfolio.holdings])
  const mints = useMemo(() => watch.map((h) => streamMint(h.mint)), [watch])
  const symbols = useMemo(() => Object.fromEntries(watch.map((h) => [streamMint(h.mint), h.symbol])), [watch])
  const live = useLiveWatch({ mints, symbols, enabled: watching, session })

  const view = watching ? applyTicks(portfolio, live.ticks) : portfolio
  const [heroRef, heroInView] = useInView<HTMLDivElement>()

  return (
    <div className="space-y-8">
      <StickySummary
        visible={!heroInView}
        live={watching && live.status === 'live'}
        items={[
          { label: 'Realizable', value: formatUsd(view.realizableValueUsd) },
          { label: 'Gap', value: formatUsd(view.gapUsd), tone: 'ember' },
        ]}
      />
      <LiveBar
        watching={watching}
        status={live.status}
        count={watch.length}
        maxSeconds={live.maxSeconds}
        startedAt={live.startedAt}
        onStart={() => setWatching(true)}
        onStop={() => setWatching(false)}
        onResume={() => setSession((n) => n + 1)}
      />
      <div className="grid gap-8 lg:grid-cols-[400px_1fr] lg:items-start">
        <div className="space-y-6 lg:sticky lg:top-24">
          <div ref={heroRef}>
            <HeroValue portfolio={view} live={watching && live.status === 'live'} />
          </div>
          <ShareMenu path={`/app/wallet/${address}`} summary={walletSummary(view)} fileName={`realizable-${address.slice(0, 6)}`} card={() => walletCard(view)} />
          {watching && <AlertsFeed alerts={live.alerts} live={live.status === 'live'} onClear={live.clearAlerts} />}
        </div>
        <section aria-label="Holdings" className="min-w-0">
          <div className="mb-4 flex items-end justify-between">
            <h2 className="display text-[32px] leading-none text-ink">Holdings</h2>
            <span className="label">
              {view.shownCount < view.holdingsCount ? `Largest ${view.shownCount} of ${view.holdingsCount}` : `${view.shownCount} tokens`}
            </span>
          </div>
          <Holdings holdings={view.holdings} wallet={address} />
          <p className="mt-4 text-[12.5px] leading-relaxed text-subtle">
            Safe size is the most you could sell while keeping price impact under {view.limitPct}%. Holder and trading checks run on the 10 largest holdings. Tap a token for pools, a size slider and an unwind plan.
          </p>
        </section>
      </div>
    </div>
  )
}

export default function Wallet() {
  const { address = '' } = useParams()

  useEffect(() => {
    if (isSolanaAddress(address)) setLastAddress(address)
  }, [address])

  if (!isSolanaAddress(address)) {
    return (
      <>
        <AppHeader />
        <main className="px-5 py-20">
          <StateCard
            tone="danger"
            title="Not a Solana address"
            body="The address in this link is not valid. Solana addresses are 32 to 44 letters and numbers."
            actions={<ButtonLink to="/app">Enter an address</ButtonLink>}
          />
        </main>
      </>
    )
  }

  return (
    <>
      <AppHeader address={address} />
      <main id="main" className="mx-auto max-w-[1200px] px-5 pb-24 pt-8 md:px-8 md:pt-12">
        <h1 className="sr-only">Holdings and realizable value for {shortAddress(address, 4, 4)}</h1>
        <Body address={address} />
        {ATTRIBUTION}
      </main>
    </>
  )
}
