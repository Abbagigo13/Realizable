import { getPortfolio, type PortfolioReport } from './portfolio'
import { getSparkline } from './history'
import { getFeaturedStock } from './stocks'
import { getTokenReport } from './token'

// A public Solana address shown as a live example on the landing page. Anyone can look it up onchain.
const EXAMPLE_ADDRESS = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM'
const HOLDINGS_SHOWN = 4

export async function getExamples() {
  const [portfolio, featured] = await Promise.all([getPortfolio(EXAMPLE_ADDRESS).catch(() => null), getFeaturedStock().catch(() => null)])

  const wallet: PortfolioReport | null = portfolio ? { ...portfolio, holdings: portfolio.holdings.slice(0, HOLDINGS_SHOWN) } : null

  let stock = null
  if (featured) {
    const [report, history] = await Promise.all([getTokenReport(featured.mint, null).catch(() => null), getSparkline(featured.mint, featured.coinId)])
    stock = {
      ...featured,
      history,
      depthUsd: report?.totalLiquidityUsd ?? null,
      safeSizeUsd: report?.safeSizeUsd ?? null,
      limitPct: report?.limitPct ?? 2,
      concentratedHolders: report?.concentratedHolders ?? false,
      washVolumeSuspected: report?.washVolumeSuspected ?? false,
    }
  }
  return { address: EXAMPLE_ADDRESS, wallet, stock, updatedAt: new Date().toISOString() }
}
