// A small reader for Solana transactions, enough to check what a swap would do before a wallet signs it.
// It reads the wire format directly, so no Solana library is needed in the browser.

const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

export function base58Encode(bytes: Uint8Array): string {
  let zeros = 0
  while (zeros < bytes.length && bytes[zeros] === 0) zeros += 1
  const digits: number[] = []
  for (let i = zeros; i < bytes.length; i += 1) {
    let carry = bytes[i]
    for (let j = 0; j < digits.length; j += 1) {
      carry += digits[j] << 8
      digits[j] = carry % 58
      carry = Math.floor(carry / 58)
    }
    while (carry > 0) {
      digits.push(carry % 58)
      carry = Math.floor(carry / 58)
    }
  }
  return '1'.repeat(zeros) + digits.reverse().map((d) => ALPHABET[d]).join('')
}

export function base58Decode(text: string): Uint8Array {
  let zeros = 0
  while (zeros < text.length && text[zeros] === '1') zeros += 1
  const bytes: number[] = []
  for (let i = zeros; i < text.length; i += 1) {
    const value = ALPHABET.indexOf(text[i])
    if (value < 0) throw new Error('Not a base58 string.')
    let carry = value
    for (let j = 0; j < bytes.length; j += 1) {
      carry += bytes[j] * 58
      bytes[j] = carry & 0xff
      carry >>= 8
    }
    while (carry > 0) {
      bytes.push(carry & 0xff)
      carry >>= 8
    }
  }
  return new Uint8Array([...new Array<number>(zeros).fill(0), ...bytes.reverse()])
}

export interface ParsedInstruction {
  program: string
  programIndex: number
  accountIndexes: number[]
  data: Uint8Array
}

export interface ParsedTransaction {
  version: 'legacy' | number
  numRequiredSignatures: number
  staticKeys: string[]
  instructions: ParsedInstruction[]
  lookupTableCount: number
}

class Reader {
  offset = 0
  constructor(readonly bytes: Uint8Array) {}

  u8(): number {
    if (this.offset >= this.bytes.length) throw new Error('The transaction ended early.')
    return this.bytes[this.offset++]
  }

  compactU16(): number {
    let value = 0
    for (let shift = 0; shift < 21; shift += 7) {
      const byte = this.u8()
      value |= (byte & 0x7f) << shift
      if ((byte & 0x80) === 0) return value
    }
    throw new Error('The transaction has a bad length field.')
  }

  take(length: number): Uint8Array {
    if (this.offset + length > this.bytes.length) throw new Error('The transaction ended early.')
    const slice = this.bytes.slice(this.offset, this.offset + length)
    this.offset += length
    return slice
  }
}

/** Read a serialized transaction (legacy or version 0). Throws on anything it does not understand. */
export function parseTransaction(bytes: Uint8Array): ParsedTransaction {
  const reader = new Reader(bytes)
  const signatureCount = reader.compactU16()
  reader.take(signatureCount * 64)

  let version: 'legacy' | number = 'legacy'
  const first = bytes[reader.offset]
  if ((first & 0x80) !== 0) {
    version = first & 0x7f
    if (version !== 0) throw new Error(`Transaction version ${version} is not supported by this check.`)
    reader.u8()
  }

  const numRequiredSignatures = reader.u8()
  reader.u8()
  reader.u8()
  const keyCount = reader.compactU16()
  const staticKeys = Array.from({ length: keyCount }, () => base58Encode(reader.take(32)))
  reader.take(32) // recent blockhash

  const instructionCount = reader.compactU16()
  const instructions: ParsedInstruction[] = []
  for (let i = 0; i < instructionCount; i += 1) {
    const programIndex = reader.u8()
    const accountIndexes = Array.from(reader.take(reader.compactU16()))
    const data = reader.take(reader.compactU16())
    if (programIndex >= staticKeys.length) throw new Error('An instruction points at a program that is not in the transaction.')
    instructions.push({ program: staticKeys[programIndex], programIndex, accountIndexes, data })
  }

  let lookupTableCount = 0
  if (version === 0) {
    lookupTableCount = reader.compactU16()
    for (let i = 0; i < lookupTableCount; i += 1) {
      reader.take(32)
      reader.take(reader.compactU16())
      reader.take(reader.compactU16())
    }
  }
  return { version, numRequiredSignatures, staticKeys, instructions, lookupTableCount }
}
