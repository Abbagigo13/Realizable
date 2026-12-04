import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getWallets } from '@wallet-standard/app'
import type { Wallet, WalletAccount } from '@wallet-standard/base'
import type { StandardConnectFeature, StandardDisconnectFeature, StandardEventsFeature } from '@wallet-standard/features'
import type { SolanaSignMessageFeature, SolanaSignTransactionFeature } from '@solana/wallet-standard-features'

// Browser wallets (Phantom, Solflare, Backpack and others) announce themselves through the Wallet Standard.
// Realizable only asks a wallet to connect and to sign a transaction you have just reviewed.
const CHAIN = 'solana:mainnet'

export type { Wallet, WalletAccount }

function usable(wallet: Wallet): boolean {
  return (wallet.chains as readonly string[]).includes(CHAIN) && 'standard:connect' in wallet.features && 'solana:signTransaction' in wallet.features
}

interface WalletContextValue {
  wallets: readonly Wallet[]
  wallet: Wallet | null
  account: WalletAccount | null
  connecting: boolean
  connect: (wallet: Wallet) => Promise<void>
  disconnect: () => Promise<void>
  /** Ask the connected wallet to sign serialized transaction bytes. The wallet shows its own approval screen. */
  signTransaction: (bytes: Uint8Array) => Promise<Uint8Array>
  /** True when the connected wallet can sign a plain text message, used only to prove you own the address. */
  canSignMessage: boolean
  /** Sign a text message and return the 64 byte signature. Nothing is sent to the chain. */
  signMessage: (message: Uint8Array) => Promise<Uint8Array>
}

const WalletContext = createContext<WalletContextValue | null>(null)

export function SolanaWalletProvider({ children }: { children: ReactNode }) {
  const [wallets, setWallets] = useState<readonly Wallet[]>([])
  const [wallet, setWallet] = useState<Wallet | null>(null)
  const [account, setAccount] = useState<WalletAccount | null>(null)
  const [connecting, setConnecting] = useState(false)

  useEffect(() => {
    const registry = getWallets()
    const refresh = () => setWallets(registry.get().filter(usable))
    refresh()
    const offRegister = registry.on('register', refresh)
    const offUnregister = registry.on('unregister', refresh)
    return () => {
      offRegister()
      offUnregister()
    }
  }, [])

  // Follow account changes made inside the wallet, such as switching or disconnecting.
  useEffect(() => {
    if (!wallet) return
    const events = (wallet.features as Partial<StandardEventsFeature>)['standard:events']
    if (!events) return
    return events.on('change', ({ accounts }) => {
      if (!accounts) return
      setAccount(accounts[0] ?? null)
      if (accounts.length === 0) setWallet(null)
    })
  }, [wallet])

  const connect = useCallback(async (next: Wallet) => {
    setConnecting(true)
    try {
      const feature = (next.features as StandardConnectFeature)['standard:connect']
      const { accounts } = await feature.connect()
      const chosen = accounts.find((a) => (a.features as readonly string[]).includes('solana:signTransaction')) ?? accounts[0]
      if (!chosen) throw new Error('The wallet did not share an account.')
      setWallet(next)
      setAccount(chosen)
    } finally {
      setConnecting(false)
    }
  }, [])

  const disconnect = useCallback(async () => {
    const feature = (wallet?.features as Partial<StandardDisconnectFeature> | undefined)?.['standard:disconnect']
    try {
      await feature?.disconnect()
    } finally {
      setWallet(null)
      setAccount(null)
    }
  }, [wallet])

  const signTransaction = useCallback(
    async (bytes: Uint8Array) => {
      if (!wallet || !account) throw new Error('Connect a wallet first.')
      const feature = (wallet.features as SolanaSignTransactionFeature)['solana:signTransaction']
      const [output] = await feature.signTransaction({ account, transaction: bytes, chain: CHAIN })
      if (!output) throw new Error('The wallet did not return a signed transaction.')
      return output.signedTransaction
    },
    [wallet, account],
  )

  const canSignMessage = Boolean(wallet && 'solana:signMessage' in wallet.features)

  const signMessage = useCallback(
    async (message: Uint8Array) => {
      if (!wallet || !account) throw new Error('Connect a wallet first.')
      const feature = (wallet.features as Partial<SolanaSignMessageFeature>)['solana:signMessage']
      if (!feature) throw new Error('This wallet cannot sign messages.')
      const [output] = await feature.signMessage({ account, message })
      if (!output) throw new Error('The wallet did not return a signature.')
      return output.signature
    },
    [wallet, account],
  )

  const value = useMemo(
    () => ({ wallets, wallet, account, connecting, connect, disconnect, signTransaction, canSignMessage, signMessage }),
    [wallets, wallet, account, connecting, connect, disconnect, signTransaction, canSignMessage, signMessage],
  )

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>
}

export function useSolanaWallet(): WalletContextValue {
  const context = useContext(WalletContext)
  if (!context) throw new Error('useSolanaWallet must be used inside SolanaWalletProvider.')
  return context
}

/** True when the error is the user declining in their wallet. */
export function isUserRejection(error: unknown): boolean {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error)
  const code = typeof error === 'object' && error !== null && 'code' in error ? (error as { code?: unknown }).code : undefined
  return code === 4001 || /reject|denied|declin|cancel/i.test(text)
}
