import { impactPct, realizableUsd, safeSizeUsd } from '@/lib/impact'
import { isSolanaAddress } from '@/lib/solana'
import type { Holding, Portfolio, RiskFlag } from '@/lib/types'

export interface SavedWallet {
  address: string
  label: string
}

export const MAX_WALLETS = 5
const STORAGE_KEY = 'realizable:treasury'
const LOW_LIQUIDITY_IMPACT_PCT = 10

/** Saved wallets are public addresses and labels, so local storage is fine. */
export function loadWallets(): SavedWallet[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const wallets: SavedWallet[] = []
    for (const item of parsed) {
      if (typeof item !== 'object' || item === null) continue
      const { address, label } = item as Record<string, unknown>
      if (typeof address === 'string' && isSolanaAddress(address) && !wallets.some((w) => w.address === address)) {
        wallets.push({ address, label: typeof label === 'string' ? label.slice(0, 40) : '' })
      }
    }
    return wallets.slice(0, MAX_WALLETS)
  } catch {
    return []
  }
}

export function saveWallets(wallets: SavedWallet[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(wallets.slice(0, MAX_WALLETS)))
  } catch {
    // Storage can be blocked in embedded views. The list then lasts for this visit only.
  }
}

/**
 * Combine several wallets into one treasury. A token held in two wallets is one position: it is sold into the same
 * pools, so the realizable value is worked out on the combined size, not added up wallet by wallet.
 */
export function mergePortfolios(portfolios: Portfolio[], limitPct = 2): Portfolio {
  const byMint = new Map<string, Holding>()
  for (const portfolio of portfolios) {
    for (const holding of portfolio.holdings) {
      const existing = byMint.get(holding.mint)
      if (!existing) {
        byMint.set(holding.mint, { ...holding, flags: [...holding.flags] })
        continue
      }
      existing.balance += holding.balance
      existing.paperValueUsd += holding.paperValueUsd
      existing.depthUsd = Math.max(existing.depthUsd ?? 0, holding.depthUsd ?? 0) || null
      existing.checked = existing.checked || holding.checked
      existing.tokenizedStock = existing.tokenizedStock || holding.tokenizedStock
      existing.logoUrl = existing.logoUrl ?? holding.logoUrl
      existing.history = existing.history ?? holding.history
      existing.change24hPct = existing.change24hPct ?? holding.change24hPct
      for (const flag of holding.flags) if (!existing.flags.includes(flag)) existing.flags.push(flag)
    }
  }

  const holdings = [...byMint.values()]
  let paper = 0
  let realizable = 0
  let noPoolValue = 0
  let noPoolCount = 0
  for (const holding of holdings) {
    const depth = holding.depthUsd
    if (depth === null || depth <= 0) {
      holding.realizableValueUsd = null
      holding.safeSizeUsd = null
      holding.flags = holding.flags.filter((flag): flag is RiskFlag => flag !== 'low_liquidity')
      noPoolValue += holding.paperValueUsd
      noPoolCount += 1
      continue
    }
    holding.realizableValueUsd = realizableUsd(holding.paperValueUsd, depth)
    holding.safeSizeUsd = Math.min(holding.paperValueUsd, safeSizeUsd(depth, limitPct))
    const thin = impactPct(holding.paperValueUsd, depth) >= LOW_LIQUIDITY_IMPACT_PCT
    const others = holding.flags.filter((flag): flag is RiskFlag => flag !== 'low_liquidity')
    holding.flags = thin ? ['low_liquidity', ...others] : others
    paper += holding.paperValueUsd
    realizable += holding.realizableValueUsd
  }
  holdings.sort((a, b) => b.paperValueUsd - a.paperValueUsd)

  const hidden = portfolios.reduce((sum, p) => sum + Math.max(0, p.holdingsCount - p.shownCount), 0)
  const oldest = portfolios.map((p) => p.updatedAt).sort()[0] ?? new Date().toISOString()
  return {
    address: 'treasury',
    paperValueUsd: paper,
    realizableValueUsd: realizable,
    gapUsd: paper - realizable,
    noPoolValueUsd: noPoolValue,
    noPoolCount,
    holdingsCount: holdings.length + hidden,
    shownCount: holdings.length,
    limitPct,
    holdings,
    updatedAt: oldest,
  }
}

/** Token names are written by anyone, so a cell that a spreadsheet would run as a formula is defused. */
export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  let text = typeof value === 'number' ? String(Number.isFinite(value) ? value : '') : value
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function holdingsToCsv(holdings: Holding[], limitPct: number): string {
  const header = [
    'symbol',
    'mint',
    'balance',
    'paper_value_usd',
    'realizable_value_usd',
    'gap_usd',
    `safe_size_usd_at_${limitPct}pct_impact`,
    'liquidity_depth_usd',
    'change_24h_pct',
    'flags',
    'tokenized_stock',
  ]
  const rows = holdings.map((h) =>
    [
      h.symbol,
      h.mint,
      h.balance,
      h.paperValueUsd,
      h.realizableValueUsd,
      h.realizableValueUsd === null ? null : h.paperValueUsd - h.realizableValueUsd,
      h.safeSizeUsd,
      h.depthUsd,
      h.change24hPct,
      h.flags.join(' '),
      h.tokenizedStock ? 'yes' : 'no',
    ]
      .map(csvCell)
      .join(','),
  )
  return [header.join(','), ...rows].join('\n') + '\n'
}
