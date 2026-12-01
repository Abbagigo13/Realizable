import { cg, num } from './coingecko'

interface OhlcvResponse {
  data?: { attributes?: { ohlcv_list?: number[][] } }
}

interface MarketChartResponse {
  prices?: Array<[number, number]>
}

const TTL = 10 * 60_000
const POINTS = 42
const WRAPPED_SOL = 'So11111111111111111111111111111111111111112'
const NATIVE_SOL = '11111111111111111111111111111111'

function downsample(values: number[], points: number): number[] {
  if (values.length <= points) return values
  const step = (values.length - 1) / (points - 1)
  return Array.from({ length: points }, (_, i) => values[Math.round(i * step)])
}

/**
 * About seven days of prices, oldest first. A Coingecko coin chart is used when the token has a coin id,
 * because it follows the market price. Otherwise the token's pool chart is used. Null when neither has data.
 */
export async function getSparkline(mintInput: string, coinId?: string | null): Promise<number[] | null> {
  if (coinId) {
    const chart = await cg<MarketChartResponse>(`/coins/${encodeURIComponent(coinId)}/market_chart?vs_currency=usd&days=7`, TTL).catch(() => null)
    const prices = chart?.prices?.map((point) => num(point[1])).filter((value): value is number => value !== null)
    if (prices && prices.length >= 2) return downsample(prices, POINTS)
  }

  const mint = mintInput === NATIVE_SOL ? WRAPPED_SOL : mintInput
  const response = await cg<OhlcvResponse>(`/onchain/networks/solana/tokens/${mint}/ohlcv/hour?aggregate=4&limit=${POINTS}`, TTL).catch(() => null)
  const rows = response?.data?.attributes?.ohlcv_list
  if (!rows || rows.length < 4) return null
  // Each row is [time, open, high, low, close, volume], newest first.
  const closes = rows.map((row) => num(row[4])).filter((value): value is number => value !== null)
  return closes.length >= 4 ? closes.reverse() : null
}
