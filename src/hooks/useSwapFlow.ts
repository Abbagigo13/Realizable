import { useCallback, useState } from 'react'
import { api, ApiError } from '@/lib/api'
import { base64ToBytes, bytesToBase64 } from '@/lib/base64'
import { QUOTE_TTL_MS, USDC_MINT, type SwapOrder, type SwapResult } from '@/lib/swap'
import { verifySwap, type Verification } from '@/lib/txVerify'
import { isUserRejection } from '@/lib/wallet'

export type SwapPhase = 'idle' | 'quoting' | 'ready' | 'signing' | 'sending' | 'success' | 'error'

interface FlowError {
  message: string
  /** The user declined in their wallet. Nothing was sent. */
  declined: boolean
}

interface State {
  phase: SwapPhase
  order: SwapOrder | null
  result: SwapResult | null
  error: FlowError | null
  /** What the checks found in the transaction. Null until the checks have run. */
  verification: Verification | null
}

const INITIAL: State = { phase: 'idle', order: null, result: null, error: null, verification: null }

/**
 * The swap steps, each tied to a real event: build the order, ask the wallet to sign, send the signed
 * transaction. Nothing moves on a timer. If anything fails, the screen keeps the reason.
 */
export function useSwapFlow(sign: (bytes: Uint8Array) => Promise<Uint8Array>) {
  const [state, setState] = useState<State>(INITIAL)

  const reset = useCallback(() => setState(INITIAL), [])

  const quote = useCallback(async (mint: string, taker: string, sizeUsd: number) => {
    setState({ ...INITIAL, phase: 'quoting' })
    try {
      const params = new URLSearchParams({ mint, taker, sizeUsd: String(sizeUsd) })
      const order = await api<SwapOrder>(`/swap/order?${params.toString()}`)
      // The server built this transaction, so read it before showing a button that signs it.
      const verification = await verifySwap({
        transactionBase64: order.transaction,
        taker,
        expectedFeePayer: order.signatureFeePayer,
        inputMint: order.mint,
        inputRaw: BigInt(order.inputRaw),
        usdcMint: USDC_MINT,
      })
      setState({ ...INITIAL, phase: 'ready', order, verification })
    } catch (error) {
      const message = error instanceof ApiError || error instanceof Error ? error.message : 'Could not get a quote.'
      setState({ ...INITIAL, phase: 'error', error: { message, declined: false } })
    }
  }, [])

  const confirm = useCallback(
    async (order: SwapOrder, verification: Verification | null) => {
      if (!verification || verification.blocked) {
        setState({ ...INITIAL, phase: 'error', error: { message: 'This transaction did not pass the safety checks, so it was not sent to your wallet.', declined: false } })
        return
      }
      if (Date.now() - order.fetchedAt > QUOTE_TTL_MS) {
        setState({ ...INITIAL, phase: 'error', error: { message: 'This quote is out of date. Get a fresh one before signing.', declined: false } })
        return
      }
      setState({ ...INITIAL, phase: 'signing', order })
      let signed: Uint8Array
      try {
        signed = await sign(base64ToBytes(order.transaction))
      } catch (error) {
        const declined = isUserRejection(error)
        setState({
          ...INITIAL,
          phase: 'error',
          order,
          error: { declined, message: declined ? 'You declined the request in your wallet. Nothing was sent.' : 'The wallet could not sign this transaction.' },
        })
        return
      }

      setState({ ...INITIAL, phase: 'sending', order })
      try {
        const result = await api<SwapResult>('/swap/execute', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ signedTransaction: bytesToBase64(signed), requestId: order.requestId }),
        })
        if (result.status === 'Success') {
          setState({ ...INITIAL, phase: 'success', order, result })
        } else {
          setState({ ...INITIAL, phase: 'error', order, result, error: { declined: false, message: result.error ?? 'The swap did not go through. Check your wallet for the result.' } })
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not send the swap.'
        setState({ ...INITIAL, phase: 'error', order, error: { declined: false, message: `${message} If you were charged, check your wallet before trying again.` } })
      }
    },
    [sign],
  )

  return { ...state, quote, confirm, reset }
}
