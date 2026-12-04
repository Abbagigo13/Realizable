import { describe, expect, test } from 'bun:test'
import fixtures from './fixtures/orders.json'
import { base58Decode, base58Encode, parseTransaction } from '../src/lib/txParse'
import { associatedTokenAddress, isOnCurve, verifySwap, type VerifyInput } from '../src/lib/txVerify'

const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
const SYSTEM = '11111111111111111111111111111111'
const TAKER = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM'
const OTHER = 'GpMZbSM2GgvTKHJirzeGfMFoaZ8UR2X7F4v8vHTvxFbL'

const toInput = (f: (typeof fixtures)[number], overrides: Partial<VerifyInput> = {}): VerifyInput => ({
  transactionBase64: f.transaction,
  taker: f.taker,
  expectedFeePayer: f.expectedFeePayer === f.taker ? null : f.expectedFeePayer,
  inputMint: f.inputMint,
  inputRaw: BigInt(f.inputRaw),
  usdcMint: USDC,
  ...overrides,
})

const status = (result: Awaited<ReturnType<typeof verifySwap>>, id: string) => result.checks.find((check) => check.id === id)?.status

// Build a small unsigned legacy transaction so each dangerous instruction can be tested on its own.
function compact(value: number): number[] {
  const out: number[] = []
  let v = value
  while (v >= 0x80) {
    out.push((v & 0x7f) | 0x80)
    v >>= 7
  }
  out.push(v)
  return out
}

function buildTx(keys: string[], instructions: Array<{ program: string; accounts: string[]; data: number[] }>): string {
  const bytes: number[] = [...compact(1), ...new Array<number>(64).fill(0), 1, 0, keys.length - 1, ...compact(keys.length)]
  for (const key of keys) bytes.push(...base58Decode(key))
  bytes.push(...new Array<number>(32).fill(7), ...compact(instructions.length))
  for (const instruction of instructions) {
    bytes.push(keys.indexOf(instruction.program), ...compact(instruction.accounts.length), ...instruction.accounts.map((a) => keys.indexOf(a)))
    bytes.push(...compact(instruction.data.length), ...instruction.data)
  }
  return Buffer.from(bytes).toString('base64')
}

const lamports = (n: number) => [0, 0, 0, 0, 0, 0, 0, 0].map((_, i) => Math.floor(n / 256 ** i) % 256)

const run = (instructions: Parameters<typeof buildTx>[1], inputRaw = 0n) =>
  verifySwap({
    transactionBase64: buildTx([TAKER, OTHER, SYSTEM, TOKEN], instructions),
    taker: TAKER,
    expectedFeePayer: null,
    inputMint: 'SomeOtherToken1111111111111111111111111111',
    inputRaw,
    usdcMint: USDC,
  })

describe('reading real swap transactions', () => {
  for (const fixture of fixtures) {
    test(`${fixture.name} parses and is not blocked`, async () => {
      const parsed = parseTransaction(new Uint8Array(Buffer.from(fixture.transaction, 'base64')))
      expect(parsed.instructions.length).toBeGreaterThan(1)
      const result = await verifySwap(toInput(fixture))
      expect(result.blocked).toBe(false)
      expect(status(result, 'signer')).toBe('pass')
      expect(status(result, 'programs')).toBe('pass')
    })
  }

  test('finds the real USDC account of the wallet inside the transaction', async () => {
    const fixture = fixtures[1]
    const parsed = parseTransaction(new Uint8Array(Buffer.from(fixture.transaction, 'base64')))
    const expected = await associatedTokenAddress(fixture.taker, USDC)
    expect(parsed.staticKeys.includes(expected)).toBe(true)
    expect(status(await verifySwap(toInput(fixture)), 'destination')).toBe('pass')
  })

  test('blocks a wrapped SOL transaction that moves more SOL than the swap sells', async () => {
    const result = await verifySwap(toInput(fixtures[0], { inputRaw: 1_000n }))
    expect(status(result, 'sol')).toBe('fail')
    expect(result.blocked).toBe(true)
  })

  test('blocks when the connected wallet is not the signer', async () => {
    const result = await verifySwap(toInput(fixtures[1], { taker: OTHER }))
    expect(status(result, 'signer')).toBe('fail')
    expect(result.blocked).toBe(true)
  })

  test('warns about a fee payer the service did not name', async () => {
    const result = await verifySwap(toInput(fixtures[1], { expectedFeePayer: OTHER }))
    expect(status(result, 'fee-payer')).toBe('warn')
  })

  test('refuses text that is not a transaction', async () => {
    const result = await verifySwap(toInput(fixtures[1], { transactionBase64: 'AAAA' }))
    expect(result.blocked).toBe(true)
  })
})

describe('dangerous instructions are blocked', () => {
  test('approving another address to spend your tokens', async () => {
    const result = await run([{ program: TOKEN, accounts: [OTHER, OTHER, TAKER], data: [4, ...lamports(1_000_000)] }])
    expect(status(result, 'tokens')).toBe('fail')
    expect(result.blocked).toBe(true)
  })

  test('sending your tokens directly to another account', async () => {
    const result = await run([{ program: TOKEN, accounts: [OTHER, OTHER, TAKER], data: [3, ...lamports(5)] }])
    expect(status(result, 'tokens')).toBe('fail')
  })

  test('handing over control of an account', async () => {
    const result = await run([{ program: TOKEN, accounts: [OTHER, TAKER], data: [6, 0] }])
    expect(status(result, 'tokens')).toBe('fail')
  })

  test('closing a token account into someone else', async () => {
    const result = await run([{ program: TOKEN, accounts: [OTHER, OTHER, TAKER], data: [9] }])
    expect(status(result, 'tokens')).toBe('fail')
  })

  test('closing a token account back to you is fine', async () => {
    const result = await run([{ program: TOKEN, accounts: [OTHER, TAKER, TAKER], data: [9] }])
    expect(status(result, 'tokens')).toBe('pass')
  })

  test('changing the owner of your wallet account', async () => {
    const result = await run([{ program: SYSTEM, accounts: [TAKER], data: [1, 0, 0, 0, ...new Array<number>(32).fill(9)] }])
    expect(status(result, 'system')).toBe('fail')
    expect(result.blocked).toBe(true)
  })

  test('sending SOL out beyond the small rent allowance', async () => {
    const result = await run([{ program: SYSTEM, accounts: [TAKER, OTHER], data: [2, 0, 0, 0, ...lamports(5_000_000_000)] }])
    expect(status(result, 'sol')).toBe('fail')
  })

  test('a small SOL transfer for account rent is allowed', async () => {
    const result = await run([{ program: SYSTEM, accounts: [TAKER, OTHER], data: [2, 0, 0, 0, ...lamports(2_000_000)] }])
    expect(status(result, 'sol')).toBe('pass')
  })
})

describe('address helpers', () => {
  test('base58 round trips, including leading zeros', () => {
    for (const text of [SYSTEM, TAKER, USDC]) expect(base58Encode(base58Decode(text))).toBe(text)
  })

  test('a wallet address is on the curve and a derived account is not', async () => {
    expect(isOnCurve(base58Decode(TAKER))).toBe(true)
    expect(isOnCurve(base58Decode(await associatedTokenAddress(TAKER, USDC)))).toBe(false)
  })
})
