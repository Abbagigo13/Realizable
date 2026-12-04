import { describe, expect, test } from 'bun:test'
import { csvCell, holdingsToCsv, mergePortfolios } from '../src/lib/treasury'
import { realizableUsd } from '../shared/impact'
import type { Holding, Portfolio } from '../src/lib/types'

function holding(over: Partial<Holding>): Holding {
  return {
    mint: 'MintA',
    symbol: 'AAA',
    balance: 10,
    paperValueUsd: 100_000,
    realizableValueUsd: null,
    safeSizeUsd: null,
    depthUsd: 1_000_000,
    change24hPct: null,
    history: null,
    tokenizedStock: false,
    flags: [],
    checked: false,
    estimated: true,
    ...over,
  }
}

function portfolio(holdings: Holding[], over: Partial<Portfolio> = {}): Portfolio {
  return {
    address: 'x',
    paperValueUsd: 0,
    realizableValueUsd: 0,
    gapUsd: 0,
    noPoolValueUsd: 0,
    noPoolCount: 0,
    holdingsCount: holdings.length,
    shownCount: holdings.length,
    limitPct: 2,
    holdings,
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...over,
  }
}

describe('mergePortfolios', () => {
  test('one token in two wallets is a single position sold together', () => {
    const merged = mergePortfolios([portfolio([holding({ paperValueUsd: 400_000 })]), portfolio([holding({ paperValueUsd: 600_000 })])])
    expect(merged.holdings).toHaveLength(1)
    const position = merged.holdings[0]
    expect(position.paperValueUsd).toBe(1_000_000)
    expect(position.balance).toBe(20)
    const together = realizableUsd(1_000_000, 1_000_000)
    const separately = realizableUsd(400_000, 1_000_000) + realizableUsd(600_000, 1_000_000)
    expect(position.realizableValueUsd).toBeCloseTo(together, 6)
    expect(together).toBeLessThan(separately)
    expect(merged.realizableValueUsd).toBeCloseTo(together, 6)
    expect(merged.gapUsd).toBeCloseTo(1_000_000 - together, 6)
  })

  test('tokens without a pool stay out of the totals and are counted', () => {
    const merged = mergePortfolios([portfolio([holding({ mint: 'B', depthUsd: null, paperValueUsd: 5_000 }), holding({ paperValueUsd: 1_000 })])])
    expect(merged.noPoolCount).toBe(1)
    expect(merged.noPoolValueUsd).toBe(5_000)
    expect(merged.paperValueUsd).toBe(1_000)
    expect(merged.holdings.find((h) => h.mint === 'B')?.realizableValueUsd).toBeNull()
  })

  test('the low liquidity flag is recomputed for the combined size and other flags are kept', () => {
    const thin = holding({ paperValueUsd: 50_000, depthUsd: 100_000, flags: ['concentrated_holders'] })
    const merged = mergePortfolios([portfolio([thin]), portfolio([{ ...thin, flags: ['wash_volume'] }])])
    const flags = merged.holdings[0].flags
    expect(flags).toContain('low_liquidity')
    expect(flags).toContain('concentrated_holders')
    expect(flags).toContain('wash_volume')
  })

  test('holdings are sorted by paper value and hidden holdings are counted', () => {
    const merged = mergePortfolios([
      portfolio([holding({ mint: 'S', paperValueUsd: 10 }), holding({ mint: 'L', paperValueUsd: 9_000 })], { holdingsCount: 120, shownCount: 2 }),
    ])
    expect(merged.holdings.map((h) => h.mint)).toEqual(['L', 'S'])
    expect(merged.holdingsCount).toBe(2 + 118)
  })
})

describe('csv', () => {
  test('cells that a spreadsheet would run as a formula are defused', () => {
    expect(csvCell('=HYPERLINK("http://evil")')).toBe('"\'=HYPERLINK(""http://evil"")"')
    expect(csvCell('+1')).toBe("'+1")
    expect(csvCell('@sum')).toBe("'@sum")
  })

  test('quotes commas and handles empty values', () => {
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell(null)).toBe('')
    expect(csvCell(12.5)).toBe('12.5')
  })

  test('writes a header and one row per holding', () => {
    const csv = holdingsToCsv([holding({ symbol: '=BAD', realizableValueUsd: 90_000 })], 2)
    const lines = csv.trim().split('\n')
    expect(lines).toHaveLength(2)
    expect(lines[0].startsWith('symbol,mint,balance')).toBe(true)
    expect(lines[1].startsWith("'=BAD,")).toBe(true)
  })
})
