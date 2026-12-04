// Solana addresses are base58 strings, 32 to 44 characters (no 0, O, I or l).
const BASE58_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

export function isSolanaAddress(value: string): boolean {
  return BASE58_ADDRESS.test(value.trim())
}

export function shortAddress(address: string, head = 4, tail = 4): string {
  if (address.length <= head + tail + 1) return address
  return `${address.slice(0, head)}…${address.slice(-tail)}`
}

/** Block explorer link for a Solana mainnet transaction (the Solana entry on Circle's USDC address page uses Solscan). */
export const solanaTxUrl = (signature: string) => `https://solscan.io/tx/${signature}`

/** Block explorer link for a Solana mainnet account. */
export const solanaAccountUrl = (address: string) => `https://solscan.io/account/${address}`
