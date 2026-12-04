import { formatPercent, formatUsd } from '@/lib/format'
import { impactPct, realizableUsd } from '@/lib/impact'
import { shortAddress } from '@/lib/solana'
import type { Portfolio, TokenReport } from '@/lib/types'

export interface CardStat {
  label: string
  value: string
  tone?: 'ink' | 'ember' | 'violet'
}

export interface CardRow {
  name: string
  note: string
  value: string
}

export interface CardSpec {
  eyebrow: string
  bigLabel: string
  bigValue: string
  stats: CardStat[]
  rows: CardRow[]
  footer: string
}

const W = 1200
const H = 630
const COLORS = { bg: '#0A0A0F', raised: '#101018', hairline: 'rgba(255,255,255,0.10)', ink: '#F4F2F8', muted: '#A7A3B8', subtle: '#8B87A0', violet: '#8B3DFF', violetSoft: '#B58CFF', ember: '#FF6A2B' }
const TONE = { ink: COLORS.ink, ember: COLORS.ember, violet: COLORS.violetSoft }

const SERIF = '"Instrument Serif", serif'
const SANS = '"DM Sans", sans-serif'
const MONO = '"JetBrains Mono", monospace'

function clip(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let value = text
  while (value.length > 1 && ctx.measureText(`${value}…`).width > maxWidth) value = value.slice(0, -1)
  return `${value}…`
}

/** Draw a 1200 by 630 summary card and return it as a PNG. Uses only values already on screen. */
export async function renderCard(spec: CardSpec): Promise<Blob> {
  await Promise.all([document.fonts.load(`72px ${SERIF}`), document.fonts.load(`500 20px ${SANS}`), document.fonts.load(`12px ${MONO}`)])

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Your browser cannot draw the image.')

  ctx.fillStyle = COLORS.bg
  ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(W - 120, 40, 20, W - 120, 40, 520)
  glow.addColorStop(0, 'rgba(139,61,255,0.28)')
  glow.addColorStop(1, 'rgba(139,61,255,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)

  ctx.strokeStyle = COLORS.hairline
  ctx.lineWidth = 2
  ctx.strokeRect(24, 24, W - 48, H - 48)

  // Mark and wordmark
  ctx.strokeStyle = 'rgba(244,242,248,0.55)'
  ctx.lineWidth = 3
  ctx.strokeRect(64, 64, 34, 34)
  ctx.fillStyle = COLORS.violet
  ctx.fillRect(64, 76, 34, 22)
  ctx.fillStyle = COLORS.ember
  ctx.fillRect(64, 74, 34, 4)
  ctx.fillStyle = COLORS.ink
  ctx.font = `34px ${SERIF}`
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('Realizable', 112, 93)

  ctx.textAlign = 'right'
  ctx.fillStyle = COLORS.subtle
  ctx.font = `15px ${MONO}`
  ctx.fillText(spec.eyebrow.toUpperCase(), W - 64, 90)
  ctx.textAlign = 'left'

  // Big number
  ctx.fillStyle = COLORS.subtle
  ctx.font = `15px ${MONO}`
  ctx.fillText(spec.bigLabel.toUpperCase(), 64, 176)
  ctx.fillStyle = COLORS.ink
  ctx.font = `128px ${SERIF}`
  ctx.fillText(clip(ctx, spec.bigValue, W - 128), 60, 290)

  // Stats
  const statWidth = (W - 128) / Math.max(spec.stats.length, 1)
  spec.stats.forEach((stat, i) => {
    const x = 64 + i * statWidth
    ctx.fillStyle = COLORS.subtle
    ctx.font = `14px ${MONO}`
    ctx.fillText(stat.label.toUpperCase(), x, 352)
    ctx.fillStyle = TONE[stat.tone ?? 'ink']
    ctx.font = `500 34px ${SANS}`
    ctx.fillText(clip(ctx, stat.value, statWidth - 24), x, 396)
  })

  // Rows
  ctx.strokeStyle = COLORS.hairline
  ctx.lineWidth = 1
  spec.rows.slice(0, 3).forEach((row, i) => {
    const y = 448 + i * 42
    ctx.beginPath()
    ctx.moveTo(64, y - 28)
    ctx.lineTo(W - 64, y - 28)
    ctx.stroke()
    ctx.fillStyle = COLORS.ink
    ctx.font = `500 22px ${SANS}`
    ctx.fillText(clip(ctx, row.name, 300), 64, y)
    ctx.fillStyle = COLORS.subtle
    ctx.font = `15px ${MONO}`
    ctx.fillText(clip(ctx, row.note, 520), 400, y - 1)
    ctx.textAlign = 'right'
    ctx.fillStyle = COLORS.muted
    ctx.font = `500 22px ${SANS}`
    ctx.fillText(row.value, W - 64, y)
    ctx.textAlign = 'left'
  })

  ctx.fillStyle = COLORS.subtle
  ctx.font = `14px ${MONO}`
  ctx.fillText(clip(ctx, spec.footer, W - 128), 64, H - 50)

  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not create the image.'))), 'image/png'))
}

const FOOTER = 'Estimates from pool liquidity, before fees. Not financial advice. Data by Coingecko API.'

export function walletCard(portfolio: Portfolio): CardSpec {
  const gapPct = portfolio.paperValueUsd > 0 ? (portfolio.gapUsd / portfolio.paperValueUsd) * 100 : 0
  return {
    eyebrow: `Wallet ${shortAddress(portfolio.address, 4, 4)}`,
    bigLabel: 'Could actually sell for',
    bigValue: formatUsd(portfolio.realizableValueUsd),
    stats: [
      { label: 'Paper value', value: formatUsd(portfolio.paperValueUsd) },
      { label: 'The gap', value: `${formatUsd(portfolio.gapUsd)} (${formatPercent(gapPct)})`, tone: 'ember' },
      { label: 'Tokens priced', value: String(portfolio.shownCount) },
    ],
    rows: portfolio.holdings.slice(0, 3).map((holding) => ({
      name: holding.symbol,
      note: holding.tokenizedStock ? 'Tokenized stock' : holding.flags.includes('low_liquidity') ? 'Low liquidity' : 'Held',
      value: holding.realizableValueUsd === null ? 'n/a' : formatUsd(holding.realizableValueUsd),
    })),
    footer: FOOTER,
  }
}

export function tokenCard(report: TokenReport, sizeUsd: number, limitPct: number): CardSpec {
  const depth = report.totalLiquidityUsd
  const impact = impactPct(sizeUsd, depth)
  return {
    eyebrow: `Token ${report.symbol ?? shortAddress(report.mint, 4, 4)}`,
    bigLabel: `Selling ${formatUsd(sizeUsd)} of ${report.symbol ?? 'this token'} gets you`,
    bigValue: formatUsd(realizableUsd(sizeUsd, depth)),
    stats: [
      { label: 'Price impact', value: formatPercent(impact), tone: impact > limitPct ? 'ember' : 'ink' },
      { label: `Safe size at ${limitPct}%`, value: report.safeSizeUsd === null ? 'n/a' : formatUsd(report.safeSizeUsd), tone: 'violet' },
      { label: 'Token in pools', value: formatUsd(depth) },
    ],
    rows: report.pools.slice(0, 3).map((pool) => ({ name: pool.name, note: pool.dex, value: formatUsd(pool.liquidityUsd) })),
    footer: FOOTER,
  }
}

export function walletSummary(portfolio: Portfolio): string {
  const gapPct = portfolio.paperValueUsd > 0 ? (portfolio.gapUsd / portfolio.paperValueUsd) * 100 : 0
  return `This wallet shows ${formatUsd(portfolio.paperValueUsd)} on paper, but selling it into today's pools would get about ${formatUsd(portfolio.realizableValueUsd)} (a ${formatPercent(gapPct)} gap). Estimated with Realizable. Data by Coingecko API.`
}

export function tokenSummary(report: TokenReport, sizeUsd: number): string {
  const depth = report.totalLiquidityUsd
  return `Selling ${formatUsd(sizeUsd)} of ${report.symbol ?? 'this token'} would get about ${formatUsd(realizableUsd(sizeUsd, depth))} (${formatPercent(impactPct(sizeUsd, depth))} price impact). Estimated with Realizable. Data by Coingecko API.`
}
