import { describe, expect, test } from 'bun:test'
import { applyTicks, checkLiquidity, streamMint, watchList, type AlertMemory, type Tick } from '../src/lib/live'
import type { Holding, Portfolio } from '../src/lib/types'

const tick = (depthUsd: number | null, at = 0): Tick => ({ mint: 'M', priceUsd: 1, depthUsd, at })

describe('liquidity alerts', () => {
  test('fires once per level and re-arms after recovery', () => {
    let memory: AlertMemory | undefined
    const fired: string[] = []
    ;[100, 98, 91, 89, 70, 74, 47, 99, 80].forEach((depth, i) => {
      const result = checkLiquidity(memory, tick(depth, i), 'T')
      if (!result) return
      memory = result.memory
      if (result.alert) fired.push(`${depth}:${result.alert.level}`)
    })
    expect(fired).toEqual(['89:10', '70:25', '47:50', '80:10'])
  })

  test('ignores readings with no liquidity', () => {
    expect(checkLiquidity(undefined, tick(null), 'T')).toBeNull()
    expect(checkLiquidity(undefined, tick(0), 'T')).toBeNull()
  })

  test('a first reading never alerts', () => {
    expect(checkLiquidity(undefined, tick(5_000), 'T')?.alert).toBeNull()
  })
})

const holding = (overrides: Partial<Holding>): Holding => ({
  mint: 'M',
  symbol: 'T',
  balance: 1_000,
  paperValueUsd: 1_000,
  realizableValueUsd: 1,
  safeSizeUsd: 1,
  depthUsd: 10_000,
  change24hPct: null,
  history: null,
  tokenizedStock: false,
  flags: [],
  checked: true,
  estimated: true,
  ...overrides,
})

const portfolio = (holdings: Holding[]): Portfolio => ({
  address: 'a',
  paperValueUsd: 0,
  realizableValueUsd: 0,
  gapUsd: 0,
  noPoolValueUsd: 0,
  noPoolCount: 0,
  holdingsCount: holdings.length,
  shownCount: holdings.length,
  limitPct: 2,
  holdings,
  updatedAt: '2026-01-01T00:00:00Z',
})

describe('live re-pricing', () => {
  test('recomputes values and totals from a tick', () => {
    const base = portfolio([holding({}), holding({ mint: 'N', depthUsd: null, realizableValueUsd: null, paperValueUsd: 50 })])
    const view = applyTicks(base, { M: { mint: 'M', priceUsd: 2, depthUsd: 20_000, at: 1 } })
    expect(Math.round(view.paperValueUsd)).toBe(2_000)
    expect(Math.round(view.realizableValueUsd)).toBe(1_818)
    expect(Math.round(view.gapUsd)).toBe(182)
    expect(view.noPoolValueUsd).toBe(50)
  })

  test('adds and removes the low liquidity flag as depth changes', () => {
    const base = portfolio([holding({})])
    const thin = applyTicks(base, { M: { mint: 'M', priceUsd: 1, depthUsd: 5_000, at: 1 } })
    expect(thin.holdings[0].flags).toContain('low_liquidity')
    const deep = applyTicks(thin, { M: { mint: 'M', priceUsd: 1, depthUsd: 500_000, at: 2 } })
    expect(deep.holdings[0].flags).not.toContain('low_liquidity')
  })

  test('maps native SOL to the wrapped address the stream uses', () => {
    expect(streamMint('11111111111111111111111111111111')).toBe('So11111111111111111111111111111111111111112')
    expect(streamMint('abc')).toBe('abc')
  })

  test('watches only holdings that have a pool, largest first', () => {
    const rows = [holding({ mint: 'A' }), holding({ mint: 'B', depthUsd: null }), holding({ mint: 'C' })]
    expect(watchList(rows, 5).map((h) => h.mint)).toEqual(['A', 'C'])
    expect(watchList(rows, 1).map((h) => h.mint)).toEqual(['A'])
  })
})
