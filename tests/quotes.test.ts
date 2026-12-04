import { describe, expect, test } from 'bun:test'
import { compareQuotes, largestGap, quoteSizes } from '../src/lib/quotes'

describe('quote sizes', () => {
  test('are four sizes that rise from small to beyond the pool depth', () => {
    const sizes = quoteSizes(5_000_000)
    expect(sizes.length).toBe(4)
    expect([...sizes].sort((a, b) => a - b)).toEqual(sizes)
    expect(sizes[0]).toBeLessThan(10_000)
    expect(sizes[3]).toBeGreaterThan(5_000_000)
  })

  test('stay sensible for a tiny pool', () => {
    const sizes = quoteSizes(500)
    expect(sizes[0]).toBeGreaterThanOrEqual(10)
    expect(new Set(sizes).size).toBeGreaterThan(1)
  })
})

describe('comparing quotes with the estimate', () => {
  const depth = 100_000
  const points = [
    { sizeUsd: 10_000, impactPct: 12, outputUsdc: 8_800, router: null },
    { sizeUsd: 1_000, impactPct: 0.5, outputUsdc: 990, router: null },
  ]

  test('sorts by size and reports the difference in percentage points', () => {
    const rows = compareQuotes(points, depth)
    expect(rows.map((r) => r.sizeUsd)).toEqual([1_000, 10_000])
    expect(rows[1].estimated).toBeCloseTo(9.0909, 3)
    expect(rows[1].diff).toBeCloseTo(12 - 9.0909, 3)
  })

  test('finds the largest disagreement', () => {
    const worst = largestGap(compareQuotes(points, depth))
    expect(worst?.sizeUsd).toBe(10_000)
    expect(largestGap([])).toBeNull()
  })
})
