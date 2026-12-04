import { isSolanaAddress } from '@/lib/solana'

const KEY = 'realizable:last-address'

/** The last address analyzed on this device. It is public data, so local storage is fine. */
export function getLastAddress(): string | null {
  try {
    const value = window.localStorage.getItem(KEY)
    return value && isSolanaAddress(value) ? value : null
  } catch {
    return null
  }
}

export function setLastAddress(address: string): void {
  try {
    window.localStorage.setItem(KEY, address)
  } catch {
    // Storage can be blocked in embedded views. The tab bar then just hides Holdings.
  }
}
