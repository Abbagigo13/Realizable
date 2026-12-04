import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { addressWithSeed, verifyDeposit, verifyWithdrawal } from '../src/lib/scheduleVerify'
import { base58Decode } from '../src/lib/txParse'

interface Fixture {
  taker: string
  vaultPubkey: string
  mint?: string
  craft: { transaction: string; amount?: string; amountRaw?: string; mint: string; receiverAddress: string; inputTokenAccount: string }
}

function load(name: string): Fixture {
  return JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8')) as Fixture
}

function input(fixture: Fixture, over: Record<string, unknown> = {}) {
  return {
    transactionBase64: fixture.craft.transaction,
    taker: fixture.taker,
    mint: fixture.craft.mint,
    amountRaw: BigInt(fixture.craft.amountRaw ?? fixture.craft.amount ?? '0'),
    vault: fixture.vaultPubkey,
    inputTokenAccount: fixture.craft.inputTokenAccount,
    ...over,
  }
}

describe('verifyDeposit with real deposit transactions', () => {
  for (const name of ['dca-deposit.json', 'dca-deposit-token.json']) {
    test(`${name} passes and lands in the vault`, async () => {
      const fixture = load(name)
      const result = await verifyDeposit(input(fixture))
      expect(result.blocked).toBe(false)
      const vault = result.checks.find((c) => c.id === 'vault')
      expect(vault?.status).toBe('pass')
      expect(result.checks.find((c) => c.id === 'transfer')?.status).toBe('pass')
    })
  }

  test('a different amount is blocked', async () => {
    const fixture = load('dca-deposit.json')
    const result = await verifyDeposit(input(fixture, { amountRaw: BigInt(fixture.craft.amount ?? '0') - 1n }))
    expect(result.blocked).toBe(true)
    expect(result.checks.find((c) => c.id === 'transfer')?.status).toBe('fail')
  })

  test('a different token is blocked', async () => {
    const fixture = load('dca-deposit.json')
    const result = await verifyDeposit(input(fixture, { mint: 'So11111111111111111111111111111111111111112' }))
    expect(result.blocked).toBe(true)
  })

  test('a different destination is blocked', async () => {
    const fixture = load('dca-deposit.json')
    const result = await verifyDeposit(input(fixture, { inputTokenAccount: fixture.taker }))
    expect(result.blocked).toBe(true)
  })

  test('a vault that does not match cannot be tied to the destination', async () => {
    const fixture = load('dca-deposit.json')
    const result = await verifyDeposit(input(fixture, { vault: fixture.taker }))
    expect(result.checks.find((c) => c.id === 'vault')?.status).not.toBe('pass')
  })

  test('someone else is not asked to sign', async () => {
    const fixture = load('dca-deposit.json')
    const result = await verifyDeposit(input(fixture, { taker: fixture.vaultPubkey }))
    expect(result.blocked).toBe(true)
  })

  test('garbage is blocked', async () => {
    const fixture = load('dca-deposit.json')
    const result = await verifyDeposit(input(fixture, { transactionBase64: 'AAAA' }))
    expect(result.blocked).toBe(true)
  })
})

describe('addressWithSeed', () => {
  test('is deterministic and depends on the seed', async () => {
    const owner = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
    const base = '11111111111111111111111111111111'
    const a = await addressWithSeed(base, new Uint8Array([1, 2, 3]), owner)
    const b = await addressWithSeed(base, new Uint8Array([1, 2, 3]), owner)
    const c = await addressWithSeed(base, new Uint8Array([1, 2, 4]), owner)
    expect(a).toBe(b)
    expect(a).not.toBe(c)
  })
})

// Hand built transactions: each one adds a single dangerous instruction.

const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
const SYSTEM_PROGRAM = '11111111111111111111111111111111'
const TAKER = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM'
const OTHER = 'GpMZbSM2GgvTKHJirzeGfMFoaZ8UR2X7F4v8vHTvxFbL'
const STRANGER = 'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4'

function build(keys: string[], instructions: Array<{ program: string; accounts: string[]; data: number[] }>): string {
  const bytes: number[] = [1, ...new Array<number>(64).fill(0), 1, 0, keys.length - 1, keys.length]
  for (const key of keys) bytes.push(...base58Decode(key))
  bytes.push(...new Array<number>(32).fill(7), instructions.length)
  for (const ix of instructions) {
    bytes.push(keys.indexOf(ix.program), ix.accounts.length, ...ix.accounts.map((a) => keys.indexOf(a)), ix.data.length, ...ix.data)
  }
  return Buffer.from(bytes).toString('base64')
}

const attempt = (instructions: Array<{ program: string; accounts: string[]; data: number[] }>) =>
  verifyDeposit({
    transactionBase64: build([TAKER, OTHER, STRANGER, SYSTEM_PROGRAM, TOKEN_PROGRAM], instructions),
    taker: TAKER,
    mint: OTHER,
    amountRaw: 1n,
    vault: STRANGER,
    inputTokenAccount: OTHER,
  })

describe('verifyDeposit refuses dangerous instructions', () => {
  test('approving a spender', async () => {
    const result = await attempt([{ program: TOKEN_PROGRAM, accounts: [OTHER, STRANGER, TAKER], data: [4, 255, 255, 255, 255, 255, 255, 255, 255] }])
    expect(result.blocked).toBe(true)
    expect(result.checks.find((c) => c.id === 'danger')?.status).toBe('fail')
  })

  test('changing who controls an account', async () => {
    const result = await attempt([{ program: TOKEN_PROGRAM, accounts: [OTHER, TAKER], data: [6, 2, 1, ...new Array<number>(32).fill(9)] }])
    expect(result.blocked).toBe(true)
  })

  test('closing an account into someone else', async () => {
    const result = await attempt([{ program: TOKEN_PROGRAM, accounts: [OTHER, STRANGER, TAKER], data: [9] }])
    expect(result.blocked).toBe(true)
  })

  test('assigning your wallet to another program', async () => {
    const result = await attempt([{ program: SYSTEM_PROGRAM, accounts: [TAKER], data: [1, 0, 0, 0, ...new Array<number>(32).fill(3)] }])
    expect(result.blocked).toBe(true)
  })

  test('an unchecked transfer of your tokens', async () => {
    const result = await attempt([{ program: TOKEN_PROGRAM, accounts: [OTHER, STRANGER, TAKER], data: [3, 1, 0, 0, 0, 0, 0, 0, 0] }])
    expect(result.blocked).toBe(true)
  })

  test('a program a deposit does not need', async () => {
    const result = await attempt([{ program: STRANGER, accounts: [TAKER], data: [1] }])
    expect(result.blocked).toBe(true)
    expect(result.checks.find((c) => c.id === 'programs')?.status).toBe('fail')
  })
})

describe('verifyWithdrawal', () => {
  const withdraw = (instructions: Array<{ program: string; accounts: string[]; data: number[] }>) =>
    verifyWithdrawal({ transactionBase64: build([TAKER, OTHER, STRANGER, SYSTEM_PROGRAM, TOKEN_PROGRAM], instructions), taker: TAKER, mint: OTHER })

  test('refuses spending approvals and transfers out of your own account', async () => {
    expect((await withdraw([{ program: TOKEN_PROGRAM, accounts: [OTHER, STRANGER, TAKER], data: [4, 1, 0, 0, 0, 0, 0, 0, 0] }])).blocked).toBe(true)
    expect((await withdraw([{ program: TOKEN_PROGRAM, accounts: [OTHER, OTHER, STRANGER, TAKER], data: [12, 1, 0, 0, 0, 0, 0, 0, 0, 6] }])).blocked).toBe(true)
  })

  test('a refund to an account that is not yours needs review', async () => {
    const result = await withdraw([{ program: TOKEN_PROGRAM, accounts: [OTHER, OTHER, STRANGER, STRANGER], data: [12, 1, 0, 0, 0, 0, 0, 0, 0, 6] }])
    expect(result.blocked).toBe(false)
    expect(result.checks.find((c) => c.id === 'refund')?.status).toBe('warn')
  })

  test('garbage is blocked', async () => {
    expect((await verifyWithdrawal({ transactionBase64: 'AAAA', taker: TAKER, mint: OTHER })).blocked).toBe(true)
  })
})
