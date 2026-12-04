import { base58Decode, base58Encode, parseTransaction, type ParsedInstruction } from '@/lib/txParse'

// Checks a swap transaction before it goes to a wallet. The server builds the transaction, so the browser
// does not take it on trust: it reads what the transaction would do and refuses when it finds something
// a swap should never need. This reduces risk. It does not replace the review your wallet shows you.

export type CheckStatus = 'pass' | 'warn' | 'fail'

export interface Check {
  id: string
  status: CheckStatus
  title: string
  detail: string
}

export interface Verification {
  checks: Check[]
  /** At least one check failed. The transaction should not be signed. */
  blocked: boolean
  /** No check failed, but something needs a person's attention first. */
  needsReview: boolean
}

// Program ids below are published by Solana (core and SPL programs) and by Jupiter (Order Engine, aggregator v6).
const SYSTEM = '11111111111111111111111111111111'
const COMPUTE_BUDGET = 'ComputeBudget111111111111111111111111111111'
const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'
const ATA = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL'
const MEMO_V2 = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'
const MEMO_V1 = 'Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo'
const JUPITER_V6 = 'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4'
const JUPITERZ_ORDER_ENGINE = '61DFfeTKM7trxYcPQCM78bJ794ddZprZpAwAnLiwTpYH'
const WRAPPED_SOL = 'So11111111111111111111111111111111111111112'
const NATIVE_SOL = '11111111111111111111111111111111'

export const KNOWN_PROGRAMS: Record<string, string> = {
  [SYSTEM]: 'System',
  [COMPUTE_BUDGET]: 'Compute Budget',
  [TOKEN]: 'Token',
  [TOKEN_2022]: 'Token-2022',
  [ATA]: 'Associated Token Account',
  [MEMO_V2]: 'Memo',
  [MEMO_V1]: 'Memo',
  [JUPITER_V6]: 'Jupiter',
  [JUPITERZ_ORDER_ENGINE]: 'JupiterZ',
}

/** SOL the swap may move beyond the amount being sold, for account rent and wrapping. */
const RENT_ALLOWANCE_LAMPORTS = 10_000_000n

// ---- Program derived addresses (to find the expected USDC account for the taker) ----

const P = 2n ** 255n - 19n
const D = (((P - 121665n) % P) * modPow(121666n, P - 2n, P)) % P

function modPow(base: bigint, exponent: bigint, modulus: bigint): bigint {
  let result = 1n
  let b = ((base % modulus) + modulus) % modulus
  let e = exponent
  while (e > 0n) {
    if (e & 1n) result = (result * b) % modulus
    b = (b * b) % modulus
    e >>= 1n
  }
  return result
}

/** True when 32 bytes decode to a point on the ed25519 curve. Program derived addresses are chosen to be off it. */
export function isOnCurve(bytes: Uint8Array): boolean {
  let y = 0n
  for (let i = 31; i >= 0; i -= 1) y = (y << 8n) | BigInt(i === 31 ? bytes[i] & 0x7f : bytes[i])
  if (y >= P) return false
  const y2 = (y * y) % P
  const u = (y2 - 1n + P) % P
  const v = (D * y2 + 1n) % P
  const x2 = (u * modPow(v, P - 2n, P)) % P
  if (x2 === 0n) return true
  return modPow(x2, (P - 1n) / 2n, P) === 1n
}

async function sha256(data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', data as BufferSource))
}

export async function associatedTokenAddress(owner: string, mint: string, tokenProgram = TOKEN): Promise<string> {
  const seeds = [base58Decode(owner), base58Decode(tokenProgram), base58Decode(mint)]
  const program = base58Decode(ATA)
  const marker = new TextEncoder().encode('ProgramDerivedAddress')
  for (let bump = 255; bump >= 0; bump -= 1) {
    const parts = [...seeds, new Uint8Array([bump]), program, marker]
    const joined = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
    let offset = 0
    for (const part of parts) {
      joined.set(part, offset)
      offset += part.length
    }
    const hash = await sha256(joined)
    if (!isOnCurve(hash)) return base58Encode(hash)
  }
  throw new Error('No address found.')
}

// ---- The checks ----

const u32 = (data: Uint8Array) => (data.length >= 4 ? (data[0] | (data[1] << 8) | (data[2] << 16) | (data[3] << 24)) >>> 0 : -1)
const u64 = (data: Uint8Array, offset: number): bigint => {
  if (data.length < offset + 8) return 0n
  let value = 0n
  for (let i = 7; i >= 0; i -= 1) value = (value << 8n) | BigInt(data[offset + i])
  return value
}

export interface VerifyInput {
  transactionBase64: string
  /** The connected wallet, who will sign. */
  taker: string
  /** The payer the swap service says covers network fees, when it is not the taker. */
  expectedFeePayer: string | null
  /** The token being sold. Native SOL and wrapped SOL both count as SOL. */
  inputMint: string
  inputRaw: bigint
  usdcMint: string
}

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

const short = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`

export async function verifySwap(input: VerifyInput): Promise<Verification> {
  const checks: Check[] = []
  const add = (id: string, status: CheckStatus, title: string, detail: string) => checks.push({ id, status, title, detail })

  let tx
  try {
    tx = parseTransaction(decodeBase64(input.transactionBase64))
  } catch (error) {
    add('read', 'fail', 'Could not read the transaction', error instanceof Error ? error.message : 'It is not a valid transaction.')
    return { checks, blocked: true, needsReview: false }
  }
  add('read', 'pass', 'Transaction is readable', `A version ${tx.version} transaction with ${tx.instructions.length} instructions.`)

  const { taker } = input
  const keyAt = (index: number): string | null => (index < tx.staticKeys.length ? tx.staticKeys[index] : null)

  // 1. Your wallet is a signer, and who pays the network fee.
  const takerIndex = tx.staticKeys.indexOf(taker)
  if (takerIndex < 0 || takerIndex >= tx.numRequiredSignatures) {
    add('signer', 'fail', 'Your wallet is not set to sign', 'This transaction is not built for the wallet you connected.')
  } else {
    add('signer', 'pass', 'Built for your wallet', 'Your connected wallet is the account asked to sign.')
  }
  const feePayer = tx.staticKeys[0]
  if (feePayer === taker) {
    add('fee-payer', 'pass', 'You pay the network fee', 'The usual setup, with a small amount of SOL.')
  } else if (input.expectedFeePayer && feePayer === input.expectedFeePayer) {
    add('fee-payer', 'pass', 'A sponsor pays the network fee', `Network fees are covered by ${short(feePayer)}, which is how gasless swaps work.`)
  } else {
    add('fee-payer', 'warn', 'Unexpected fee payer', `The network fee is paid by ${short(feePayer)}, which the swap service did not name.`)
  }

  // 2. Which programs it calls.
  const programs = [...new Set(tx.instructions.map((instruction) => instruction.program))]
  const unknown = programs.filter((program) => !KNOWN_PROGRAMS[program])
  if (unknown.length === 0) {
    add('programs', 'pass', 'Only known programs', programs.map((program) => KNOWN_PROGRAMS[program]).join(', '))
  } else {
    add('programs', 'warn', `${unknown.length} program${unknown.length === 1 ? '' : 's'} not on our list`, `${unknown.map(short).join(', ')}. Routers can use other programs, so check the details in your wallet.`)
  }

  // 3. SOL leaving your wallet, and system instructions that should never appear.
  const solIsInput = input.inputMint === WRAPPED_SOL || input.inputMint === NATIVE_SOL
  const solCap = (solIsInput ? input.inputRaw : 0n) + RENT_ALLOWANCE_LAMPORTS
  let solOut = 0n
  let badSystem: string | null = null
  const systemInstructions = tx.instructions.filter((instruction) => instruction.program === SYSTEM)
  for (const instruction of systemInstructions) {
    const type = u32(instruction.data)
    const from = keyAt(instruction.accountIndexes[0])
    if (type === 2) {
      if (from === taker) solOut += u64(instruction.data, 4)
    } else if (type === 0) {
      if (from === taker) solOut += u64(instruction.data, 4)
    } else {
      badSystem = `System instruction type ${type}`
    }
  }
  if (badSystem) {
    add('system', 'fail', 'Unexpected account instruction', `${badSystem} can change who owns or controls an account. A swap does not need it.`)
  } else if (solOut > solCap) {
    add('sol', 'fail', 'Moves more SOL than the swap needs', `It would send ${formatSol(solOut)} SOL from your wallet, but the swap needs at most ${formatSol(solCap)} SOL.`)
  } else {
    add('sol', 'pass', 'SOL out is within what the swap needs', solOut === 0n ? 'No SOL leaves your wallet.' : `${formatSol(solOut)} SOL, to wrap for the swap or open accounts.`)
  }

  // 4. Token instructions that give away control of your tokens.
  const tokenProblems: string[] = []
  const tokenWarnings: string[] = []
  for (const instruction of tx.instructions.filter((i) => i.program === TOKEN || i.program === TOKEN_2022)) {
    const issue = inspectToken(instruction, taker, keyAt)
    if (issue?.level === 'fail') tokenProblems.push(issue.text)
    if (issue?.level === 'warn') tokenWarnings.push(issue.text)
  }
  if (tokenProblems.length > 0) {
    add('tokens', 'fail', 'Gives away control of your tokens', tokenProblems.join(' '))
  } else if (tokenWarnings.length > 0) {
    add('tokens', 'warn', 'Token steps to review', tokenWarnings.join(' '))
  } else {
    add('tokens', 'pass', 'No token approvals or transfers', 'It does not approve a spender or send your tokens directly.')
  }

  // 5. The USDC arrives in your own account.
  try {
    const expected = await associatedTokenAddress(taker, input.usdcMint)
    if (tx.staticKeys.includes(expected)) {
      add('destination', 'pass', 'USDC goes to your own account', `Your USDC account ${short(expected)} is part of the transaction.`)
    } else {
      add('destination', 'warn', 'Could not confirm where the USDC goes', 'Your USDC account is not listed in the transaction directly. Check the receiving account in your wallet.')
    }
  } catch {
    add('destination', 'warn', 'Could not confirm where the USDC goes', 'Check the receiving account in your wallet.')
  }

  const blocked = checks.some((check) => check.status === 'fail')
  const needsReview = !blocked && checks.some((check) => check.status === 'warn')
  return { checks, blocked, needsReview }
}

function formatSol(lamports: bigint): string {
  return (Number(lamports) / 1e9).toLocaleString('en-US', { maximumFractionDigits: 4 })
}

function inspectToken(
  instruction: ParsedInstruction,
  taker: string,
  keyAt: (index: number) => string | null,
): { level: 'fail' | 'warn'; text: string } | null {
  const type = instruction.data[0]
  const account = (position: number) => keyAt(instruction.accountIndexes[position] ?? 255)

  switch (type) {
    case 4: // Approve: source, delegate, owner
    case 13: // ApproveChecked: source, mint, delegate, owner
      return account(type === 4 ? 2 : 3) === taker ? { level: 'fail', text: 'It lets another address spend your tokens.' } : null
    case 6: // SetAuthority: account, current authority
      return account(1) === taker ? { level: 'fail', text: 'It hands control of one of your accounts to someone else.' } : null
    case 8: // Burn: account, mint, authority
    case 15: // BurnChecked
      return account(2) === taker ? { level: 'fail', text: 'It destroys some of your tokens.' } : null
    case 3: // Transfer: source, destination, authority
      return account(2) === taker ? { level: 'fail', text: 'It sends your tokens directly to another account.' } : null
    case 12: // TransferChecked: source, mint, destination, authority
      return account(3) === taker ? { level: 'fail', text: 'It sends your tokens directly to another account.' } : null
    case 9: {
      // CloseAccount: account, destination, owner. Closing a wrapped SOL account is normal if the SOL returns to you.
      if (account(2) !== taker) return null
      const destination = account(1)
      if (destination === null) return { level: 'warn', text: 'It closes one of your token accounts, and where the balance goes could not be read.' }
      return destination === taker ? null : { level: 'fail', text: 'It closes one of your token accounts and sends the balance elsewhere.' }
    }
    default:
      return null
  }
}
