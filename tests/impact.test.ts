import { describe, expect, test } from 'bun:test'
import { impactPct, realizableUsd, roundTripLossPct, safeSizeUsd } from '../shared/impact'

describe('price impact model', () => {
  test('matches the worked example in the docs', () => {
    // D = $100,000 of token in pools, selling $10,000.
    expect(impactPct(10_000, 100_000)).toBeCloseTo(9.0909, 3)
    expect(realizableUsd(10_000, 100_000)).toBeCloseTo(9090.91, 2)
    expect(safeSizeUsd(100_000, 2)).toBeCloseTo(2040.82, 2)
  })

  test('selling nothing costs nothing', () => {
    expect(impactPct(0, 50_000)).toBe(0)
    expect(realizableUsd(0, 50_000)).toBe(0)
  })

  test('the safe size lands exactly on the limit', () => {
    for (const limit of [1, 2, 5, 10, 25]) {
      const safe = safeSizeUsd(250_000, limit)
      expect(impactPct(safe, 250_000)).toBeCloseTo(limit, 6)
    }
  })

  test('selling more never returns more per dollar', () => {
    const depth = 80_000
    let previousRatio = 1
    for (const size of [100, 1_000, 10_000, 50_000, 500_000]) {
      const ratio = realizableUsd(size, depth) / size
      expect(ratio).toBeLessThan(previousRatio)
      previousRatio = ratio
    }
  })

  test('you can never receive more than you sell, or more than the pool holds', () => {
    const depth = 20_000
    const received = realizableUsd(10_000_000, depth)
    expect(received).toBeLessThan(10_000_000)
    expect(received).toBeLessThan(depth)
  })

  test('the limit is clamped to a sane range', () => {
    expect(safeSizeUsd(100_000, 0)).toBeGreaterThan(0)
    expect(safeSizeUsd(100_000, 500)).toBeCloseTo(safeSizeUsd(100_000, 50), 6)
  })
})

describe('round trip cost', () => {
  test('is zero for nothing and grows with size', () => {
    expect(roundTripLossPct(0, 100_000)).toBe(0)
    expect(roundTripLossPct(1_000, 100_000)).toBeLessThan(roundTripLossPct(10_000, 100_000))
  })

  test('is about twice the impact for a small trade', () => {
    const one = impactPct(1_000, 1_000_000)
    expect(roundTripLossPct(1_000, 1_000_000)).toBeCloseTo(one * 2, 1)
  })

  test('matches the worked numbers', () => {
    // Buy 10,000 into 100,000 of depth: impact 9.0909%. Hold 9,090.91. Sell: impact 8.3333%. Keep 83.33% of 90.91%.
    expect(roundTripLossPct(10_000, 100_000)).toBeCloseTo(100 - 0.909091 * 0.916667 * 100, 2)
  })
})

