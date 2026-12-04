export type RiskFlag = 'low_liquidity' | 'concentrated_holders' | 'wash_volume'

export interface Holding {
  mint: string
  symbol: string
  name?: string
  logoUrl?: string | null
  balance: number
  paperValueUsd: number
  /** null when the token has no tradable pool. Never shown as zero. */
  realizableValueUsd: number | null
  safeSizeUsd: number | null
  /** Value of the token sitting in all of its pools, one side only. Null when there is no pool. */
  depthUsd: number | null
  /** Price change over 24 hours, in percent. */
  change24hPct: number | null
  /** Closing prices over about 7 days, oldest first. Only the 10 largest holdings have one. */
  history: number[] | null
  tokenizedStock: boolean
  flags: RiskFlag[]
  /** True when holder and trading checks ran for this token. */
  checked: boolean
  estimated: boolean
}

export interface Portfolio {
  address: string
  /** Paper value of holdings that have a tradable pool. */
  paperValueUsd: number
  realizableValueUsd: number
  gapUsd: number
  /** Value held in tokens with no tradable pool, left out of the totals above. */
  noPoolValueUsd: number
  noPoolCount: number
  /** Holdings the address has, and how many are shown (largest first). */
  holdingsCount: number
  shownCount: number
  /** Price impact limit used for safe size, in percent. */
  limitPct: number
  holdings: Holding[]
  updatedAt: string
}

export interface PoolSummary {
  address: string
  name: string
  dex: string
  liquidityUsd: number
  volume24hUsd: number
  uniqueTraders24h: number
  washVolumeSuspected: boolean
}

export interface TokenReport {
  mint: string
  name: string | null
  symbol: string | null
  coinId?: string | null
  tokenizedStock?: boolean
  imageUrl: string | null
  pools: PoolSummary[]
  /** Value of this token sitting in all of its pools (one side), in USD. What a sale pushes against. */
  totalLiquidityUsd: number
  /** Combined size of the listed pools, both sides, in USD. */
  poolsTvlUsd: number
  volume1hUsd: number
  priceUsd: number | null
  topHolderSharePct: number | null
  washVolumeSuspected: boolean
  concentratedHolders: boolean
  limitPct: number
  safeSizeUsd: number | null
  estimated: true
  updatedAt: string
}

export interface UnwindChunk {
  sizeUsd: number
  expectedUsdc: number
  impactPct: number
  afterMinutes: number
}

export interface UnwindPlan {
  mint: string
  sizeUsd: number
  maxImpactPct: number
  chunks: UnwindChunk[]
  totalExpectedUsdc: number
  remainingUsd: number
  truncated: boolean
  estimated: true
}

export interface ExampleStock {
  coinId: string
  mint: string
  name: string
  symbol: string
  imageUrl: string | null
  priceUsd: number | null
  change24hPct: number | null
  history: number[] | null
  depthUsd: number | null
  safeSizeUsd: number | null
  limitPct: number
  concentratedHolders: boolean
  washVolumeSuspected: boolean
}

export interface Examples {
  address: string
  wallet: Portfolio | null
  stock: ExampleStock | null
  updatedAt: string
}

export interface TokenMatch {
  mint: string
  symbol: string
  name: string
  imageUrl: string | null
  priceUsd: number | null
  liquidityUsd: number
  volume24hUsd: number
}

export interface StockIssuerRow {
  mint: string
  coinId: string
  symbol: string
  name: string
  issuer: string | null
  priceUsd: number | null
  premiumPct: number | null
  depthUsd: number
  volume24hUsd: number
  safeSizeUsd: number
  current: boolean
}

export interface StockComparison {
  assetId: string
  assetName: string
  assetSymbol: string
  aggregatePriceUsd: number | null
  aggregateChange24hPct: number | null
  limitPct: number
  otherChains: number
  rows: StockIssuerRow[]
  updatedAt: string
}
