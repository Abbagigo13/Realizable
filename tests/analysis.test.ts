import { describe, expect, test } from 'bun:test'
import { isConcentrated, topHolderShare, washSuspected, type PoolStats } from '../server/analysis'

const pool = (overrides: Partial<PoolStats>): PoolStats => ({
  reserveUsd: 100_000,
  volume24hUsd: 0,
  volume1hUsd: 0,
  transactions24h: 0,
  uniqueTraders24h: 0,
  ...overrides,
})

describe('wash volume heuristic', () => {
  test('flags many trades from few wallets on a pool that turns over several times', () => {
    expect(washSuspected(pool({ transactions24h: 3_000, uniqueTraders24h: 50, volume24hUsd: 500_000 }))).toBe(true)
  })

  test('does not flag busy but broad trading', () => {
    expect(washSuspected(pool({ transactions24h: 3_000, uniqueTraders24h: 1_500, volume24hUsd: 500_000 }))).toBe(false)
  })

  test('does not flag a pool that barely turns over', () => {
    expect(washSuspected(pool({ transactions24h: 3_000, uniqueTraders24h: 50, volume24hUsd: 100_000 }))).toBe(false)
  })

  test('handles empty pools without dividing by zero', () => {
    expect(washSuspected(pool({ reserveUsd: 0 }))).toBe(false)
    expect(washSuspected(pool({ uniqueTraders24h: 0, transactions24h: 10 }))).toBe(false)
  })
})

describe('holder concentration', () => {
  test('leaves out liquidity pool accounts', () => {
    const holders = [
      { percentage: 40, label: 'LP' },
      { percentage: 30, label: null },
      { percentage: 10, label: 'Wallet 2' },
    ]
    expect(topHolderShare(holders)).toBe(40)
  })

  test('counts only the ten largest holders', () => {
    const holders = Array.from({ length: 15 }, () => ({ percentage: 5, label: null }))
    expect(topHolderShare(holders)).toBe(50)
  })

  test('concentrated starts at 50 percent', () => {
    expect(isConcentrated(49.9)).toBe(false)
    expect(isConcentrated(50)).toBe(true)
  })
})
