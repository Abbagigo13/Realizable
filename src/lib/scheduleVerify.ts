import { base58Decode, base58Encode, parseTransaction } from '@/lib/txParse'
import { associatedTokenAddress, type Check, type CheckStatus, type Verification } from '@/lib/txVerify'

// Reads the transaction that moves your tokens into the scheduling vault, before your wallet sees it.
// A deposit is simple, so the rules are strict: it may move exactly the amount you chose, of the token you
// chose, into an account that belongs to your vault, and it may not do anything else with your wallet.

const SYSTEM = '11111111111111111111111111111111'
const COMPUTE_BUDGET = 'ComputeBudget111111111111111111111111111111'
const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
const ATA = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL'
const ALLOWED_PROGRAMS = new Set([SYSTEM, COMPUTE_BUDGET, TOKEN, ATA])
const TOKEN_ACCOUNT_SIZE = 165n
const RENT_ALLOWANCE_LAMPORTS = 10_000_000n

const u32 = (data: Uint8Array) => (data.length >= 4 ? (data[0] | (data[1] << 8) | (data[2] << 16) | (data[3] << 24)) >>> 0 : -1)
function u64(data: Uint8Array, offset: number): bigint {
  if (data.length < offset + 8) return 0n
  let value = 0n
  for (let i = 7; i >= 0; i -= 1) value = (value << 8n) | BigInt(data[offset + i])
  return value
}

const short = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** The address Solana derives for an account made with createAccountWithSeed: sha256(base, seed, owner). */
export async function addressWithSeed(base: string, seed: Uint8Array, owner: string): Promise<string> {
  const bytes = new Uint8Array(32 + seed.length + 32)
  bytes.set(base58Decode(base), 0)
  bytes.set(seed, 32)
  bytes.set(base58Decode(owner), 32 + seed.length)
  return base58Encode(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
}

export interface DepositInput {
  transactionBase64: string
  /** The connected wallet, who signs. */
  taker: string
  /** The token being deposited. */
  mint: string
  /** The exact amount that should leave your wallet, in the token's smallest unit. */
  amountRaw: bigint
  /** The vault address Jupiter reported for your wallet. */
  vault: string
  /** The vault token account the deposit should land in. */
  inputTokenAccount: string
}

export async function verifyDeposit(input: DepositInput): Promise<Verification> {
  const checks: Check[] = []
  const add = (id: string, status: CheckStatus, title: string, detail: string) => checks.push({ id, status, title, detail })
  const done = (): Verification => ({
    checks,
    blocked: checks.some((c) => c.status === 'fail'),
    needsReview: checks.some((c) => c.status === 'warn'),
  })

  let tx
  try {
    tx = parseTransaction(decodeBase64(input.transactionBase64))
  } catch (error) {
    add('read', 'fail', 'Could not read the transaction', error instanceof Error ? error.message : 'It is not a valid transaction.')
    return done()
  }
  const { taker, vault } = input
  const keyAt = (index: number): string | null => (index < tx.staticKeys.length ? tx.staticKeys[index] : null)

  const takerIndex = tx.staticKeys.indexOf(taker)
  if (takerIndex < 0 || takerIndex >= tx.numRequiredSignatures) {
    add('signer', 'fail', 'Your wallet is not set to sign', 'This deposit is not built for the wallet you connected.')
  } else {
    add('signer', 'pass', 'Built for your wallet', 'Your connected wallet is the account asked to sign.')
  }
  if (tx.staticKeys[0] !== taker) add('fee-payer', 'warn', 'Unexpected fee payer', `The network fee is paid by ${short(tx.staticKeys[0])}, not your wallet.`)

  const unknown = [...new Set(tx.instructions.map((i) => i.program))].filter((p) => !ALLOWED_PROGRAMS.has(p))
  if (unknown.length > 0) add('programs', 'fail', 'Calls a program a deposit does not need', `${unknown.map(short).join(', ')}. A deposit only uses core Solana programs.`)
  else add('programs', 'pass', 'Only core Solana programs', 'System, Token, Associated Token and Compute Budget.')

  // Instructions that give away control of your tokens or accounts.
  let danger: string | null = null
  let lamportsOut = 0n
  let transferCount = 0
  let transferOk = false
  let transferDetail = ''
  let createdFromSeed: string | null = null
  let seedOwnedByToken = false
  let initializedFor: { account: string; mint: string | null; owner: string } | null = null

  for (const ix of tx.instructions) {
    const accounts = ix.accountIndexes.map(keyAt)
    if (ix.program === SYSTEM) {
      const type = u32(ix.data)
      if (type === 2) {
        if (accounts[0] === taker) lamportsOut += u64(ix.data, 4)
      } else if (type === 3) {
        // CreateAccountWithSeed: from, to, base. data: type, base, seed length, seed, lamports, space, owner.
        const seedLength = Number(u64(ix.data, 36))
        const seedEnd = 44 + seedLength
        if (seedLength > 64 || ix.data.length < seedEnd + 48) {
          danger = 'A malformed account creation'
          continue
        }
        const seed = ix.data.slice(44, seedEnd)
        const lamports = u64(ix.data, seedEnd)
        const space = u64(ix.data, seedEnd + 8)
        const owner = base58Encode(ix.data.slice(seedEnd + 16, seedEnd + 48))
        const base = base58Encode(ix.data.slice(4, 36))
        if (accounts[0] === taker) lamportsOut += lamports
        if (owner === TOKEN && space === TOKEN_ACCOUNT_SIZE && base === vault && accounts[1]) {
          if ((await addressWithSeed(base, seed, owner)) === accounts[1]) {
            createdFromSeed = accounts[1]
            seedOwnedByToken = true
          }
        } else {
          danger = 'A new account that is not a token account for your vault'
        }
      } else {
        danger = `System instruction type ${type}`
      }
    } else if (ix.program === TOKEN) {
      const type = ix.data[0]
      if (type === 12) {
        // TransferChecked: source, mint, destination, authority.
        if (accounts[3] === taker) {
          transferCount += 1
          const amount = u64(ix.data, 1)
          const matches = accounts[1] === input.mint && accounts[2] === input.inputTokenAccount && amount === input.amountRaw
          transferOk = matches
          transferDetail = matches ? '' : `It would move ${amount.toString()} units of ${accounts[1] ? short(accounts[1]) : 'an unknown token'} to ${accounts[2] ? short(accounts[2]) : 'an unknown account'}.`
        }
      } else if (type === 3) {
        if (accounts[2] === taker) {
          transferCount += 1
          transferDetail = 'It uses an unchecked transfer, which does not name the token.'
        }
      } else if (type === 4 || type === 13) {
        if (accounts[2] === taker || accounts[3] === taker) danger = 'Approving another address to spend your tokens'
      } else if (type === 6 || type === 8 || type === 15) {
        if (accounts.includes(taker)) danger = type === 6 ? 'Changing who controls an account' : 'Burning tokens'
      } else if (type === 9) {
        if (accounts[2] === taker && accounts[1] !== taker) danger = 'Closing an account of yours into someone else'
      } else if (type === 18) {
        initializedFor = { account: accounts[0] ?? '', mint: accounts[1] ?? null, owner: base58Encode(ix.data.slice(1, 33)) }
      }
    } else if (ix.program === ATA) {
      // Create associated token account: funder, account, owner, mint. Owners other than you or your vault are refused.
      const owner = accounts[2]
      if (owner && owner !== taker && owner !== vault) danger = 'Creating an account for an address that is not yours or your vault'
    }
  }

  if (danger) add('danger', 'fail', 'Does something a deposit should never do', `${danger}.`)
  else add('danger', 'pass', 'No approvals, burns or ownership changes', 'Nothing hands over control of your tokens or accounts.')

  if (transferCount === 1 && transferOk) {
    add('transfer', 'pass', 'Moves exactly the amount you chose', `${input.amountRaw.toString()} units of the token you chose, to ${short(input.inputTokenAccount)}.`)
  } else if (transferCount === 0) {
    add('transfer', 'fail', 'No matching transfer found', 'The deposit does not move the token and amount you chose.')
  } else {
    add('transfer', 'fail', 'Moves something other than what you chose', transferDetail || `The deposit has ${transferCount} transfers from your wallet.`)
  }

  const destination = input.inputTokenAccount
  let ownedByVault = false
  if (createdFromSeed === destination && seedOwnedByToken) {
    const init = initializedFor
    ownedByVault = Boolean(init && init.account === destination && init.owner === vault && init.mint === input.mint)
  } else if (destination === (await associatedTokenAddress(vault, input.mint))) {
    ownedByVault = true
  }
  if (ownedByVault) {
    add('vault', 'pass', 'Lands in an account owned by your vault', `The receiving token account is created for the vault ${short(vault)} in this same transaction.`)
  } else {
    add('vault', 'warn', 'Could not tie the destination to your vault', `The receiving account ${short(destination)} already exists, so its owner cannot be read from this transaction. Check that it belongs to ${short(vault)} before you sign.`)
  }

  if (lamportsOut > RENT_ALLOWANCE_LAMPORTS) {
    add('sol', 'fail', 'Moves more SOL than account setup needs', `It would send ${Number(lamportsOut) / 1e9} SOL from your wallet.`)
  } else {
    add('sol', 'pass', 'SOL out is only account setup', lamportsOut === 0n ? 'No SOL leaves your wallet.' : `${Number(lamportsOut) / 1e9} SOL, to open the vault token account.`)
  }
  return done()
}

export interface WithdrawalInput {
  transactionBase64: string
  taker: string
  /** The token the schedule was selling. Unsold tokens come back as this token. */
  mint: string
}

/**
 * Reads the withdrawal that cancels a schedule and returns the unsold tokens. It cannot be as strict as a deposit,
 * because the vault, not your wallet, moves the tokens. So it looks for what must never involve your wallet: spending
 * approvals, ownership changes, burns, transfers out of your own accounts, and tokens going to someone else.
 */
export async function verifyWithdrawal(input: WithdrawalInput): Promise<Verification> {
  const checks: Check[] = []
  const add = (id: string, status: CheckStatus, title: string, detail: string) => checks.push({ id, status, title, detail })
  const done = (): Verification => ({ checks, blocked: checks.some((c) => c.status === 'fail'), needsReview: checks.some((c) => c.status === 'warn') })

  let tx
  try {
    tx = parseTransaction(decodeBase64(input.transactionBase64))
  } catch (error) {
    add('read', 'fail', 'Could not read the transaction', error instanceof Error ? error.message : 'It is not a valid transaction.')
    return done()
  }
  const { taker } = input
  const keyAt = (index: number): string | null => (index < tx.staticKeys.length ? tx.staticKeys[index] : null)

  const takerIndex = tx.staticKeys.indexOf(taker)
  if (takerIndex < 0 || takerIndex >= tx.numRequiredSignatures) add('signer', 'warn', 'Your wallet is not a required signer', 'Your signature may not be needed for this withdrawal. Check it in your wallet.')
  else add('signer', 'pass', 'Built for your wallet', 'Your connected wallet is the account asked to sign.')

  const unknown = [...new Set(tx.instructions.map((i) => i.program))].filter((p) => !ALLOWED_PROGRAMS.has(p))
  if (unknown.length > 0) add('programs', 'warn', 'Programs not on our list', `${unknown.map(short).join(', ')}. Check the details in your wallet.`)
  else add('programs', 'pass', 'Only core Solana programs', 'System, Token, Associated Token and Compute Budget.')

  let danger: string | null = null
  let lamportsOut = 0n
  const refunds: Array<string | null> = []
  for (const ix of tx.instructions) {
    const accounts = ix.accountIndexes.map(keyAt)
    if (ix.program === SYSTEM) {
      const type = u32(ix.data)
      if (type === 2 || type === 0) {
        if (accounts[0] === taker) lamportsOut += u64(ix.data, 4)
      } else if (type === 3) {
        if (accounts[0] === taker) lamportsOut += u64(ix.data, 36 + 8 + Number(u64(ix.data, 36)))
      } else {
        danger = `System instruction type ${type}`
      }
    } else if (ix.program === TOKEN) {
      const type = ix.data[0]
      if (type === 12 && accounts[3] === taker) danger = 'Transferring tokens out of your own account'
      else if (type === 3 && accounts[2] === taker) danger = 'Transferring tokens out of your own account'
      else if (type === 12) refunds.push(accounts[2])
      else if (type === 4 || type === 13) {
        if (accounts[2] === taker || accounts[3] === taker) danger = 'Approving another address to spend your tokens'
      } else if (type === 6 || type === 8 || type === 15) {
        if (accounts.includes(taker)) danger = type === 6 ? 'Changing who controls an account' : 'Burning tokens'
      } else if (type === 9 && accounts[2] === taker && accounts[1] !== taker) danger = 'Closing an account of yours into someone else'
    }
  }
  if (danger) add('danger', 'fail', 'Does something a withdrawal should never do', `${danger}.`)
  else add('danger', 'pass', 'No approvals, burns or ownership changes', 'Nothing hands over control of your tokens or accounts.')

  if (refunds.length > 0) {
    const mine = await associatedTokenAddress(taker, input.mint)
    const strangers = refunds.filter((destination) => destination !== mine)
    if (strangers.length === 0) add('refund', 'pass', 'Tokens return to your own account', 'The unsold tokens go to your usual account for this token.')
    else add('refund', 'warn', 'A destination is not your usual account', `${strangers.map((s) => (s ? short(s) : 'an unknown account')).join(', ')}. Check where the tokens go in your wallet.`)
  } else {
    add('refund', 'warn', 'No token transfer found', 'The tokens may come back through a program. Check the details in your wallet.')
  }

  if (lamportsOut > RENT_ALLOWANCE_LAMPORTS) add('sol', 'fail', 'Moves more SOL than account setup needs', `It would send ${Number(lamportsOut) / 1e9} SOL from your wallet.`)
  else add('sol', 'pass', 'SOL out is only account setup', lamportsOut === 0n ? 'No SOL leaves your wallet.' : `${Number(lamportsOut) / 1e9} SOL.`)
  return done()
}
