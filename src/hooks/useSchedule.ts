import { useCallback, useEffect, useRef, useState } from 'react'
import { base64ToBytes, bytesToBase64 } from '@/lib/base64'
import { scheduleApi, withSession, type Craft, type ScheduleOrder, type Signers, type Vault } from '@/lib/schedule'
import { verifyDeposit, verifyWithdrawal } from '@/lib/scheduleVerify'
import type { Verification } from '@/lib/txVerify'
import { isUserRejection } from '@/lib/wallet'

export interface ScheduleParams {
  mint: string
  totalUsd: number
  rounds: number
  intervalSeconds: number
  /** Do not sell while Jupiter's price for the token is below this. Null for no floor. */
  floorUsd: number | null
}

export type CreatePhase = 'idle' | 'working' | 'review' | 'signing' | 'creating' | 'success' | 'error'
export type CreateStep = 'signin' | 'vault' | 'deposit'

interface CreateState {
  phase: CreatePhase
  step: CreateStep | null
  params: ScheduleParams | null
  vault: Vault | null
  craft: Craft | null
  verification: Verification | null
  result: { id: string; txSignature: string } | null
  error: string | null
  declined: boolean
}

const CREATE_INITIAL: CreateState = { phase: 'idle', step: null, params: null, vault: null, craft: null, verification: null, result: null, error: null, declined: false }

function describe(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}

/** Latest wallet functions without making every callback change when the wallet re-renders. */
function useLatest<T>(value: T) {
  const ref = useRef(value)
  useEffect(() => {
    ref.current = value
  }, [value])
  return ref
}

/**
 * Create a scheduled sale. Each step waits for a real answer: sign in, find the vault, build the deposit, check it,
 * then ask the wallet to sign. A deposit that fails the checks is never sent to the wallet.
 */
export function useCreateSchedule(signers: Signers | null) {
  const [state, setState] = useState<CreateState>(CREATE_INITIAL)
  const latest = useLatest(signers)

  const reset = useCallback(() => setState(CREATE_INITIAL), [])

  const prepare = useCallback(
    async (params: ScheduleParams) => {
      const current = latest.current
      if (!current) return
      setState({ ...CREATE_INITIAL, phase: 'working', step: 'signin', params })
      try {
        const vault = await withSession(current, (token) => {
          setState((s) => ({ ...s, step: 'vault' }))
          return scheduleApi.vault(token)
        })
        setState((s) => ({ ...s, step: 'deposit', vault }))
        const craft = await withSession(current, (token) => scheduleApi.craft(token, { userAddress: current.address, mint: params.mint, totalUsd: params.totalUsd }))
        const verification = await verifyDeposit({
          transactionBase64: craft.transaction,
          taker: current.address,
          mint: params.mint,
          amountRaw: BigInt(craft.amountRaw),
          vault: vault.vaultPubkey,
          inputTokenAccount: craft.inputTokenAccount,
        })
        setState((s) => ({ ...s, phase: 'review', step: null, craft, vault, verification }))
      } catch (error) {
        setState({ ...CREATE_INITIAL, phase: 'error', params, error: describe(error, 'Could not prepare the schedule.'), declined: isUserRejection(error) })
      }
    },
    [latest],
  )

  const confirm = useCallback(async () => {
    const current = latest.current
    const { craft, params, verification } = state
    if (!current || !craft || !params) return
    if (!verification || verification.blocked) {
      setState((s) => ({ ...s, phase: 'error', error: 'The deposit did not pass the safety checks, so it was not sent to your wallet.', declined: false }))
      return
    }
    setState((s) => ({ ...s, phase: 'signing', error: null }))
    try {
      const signed = await current.signTransaction(base64ToBytes(craft.transaction))
      setState((s) => ({ ...s, phase: 'creating' }))
      const result = await withSession(current, (token) =>
        scheduleApi.create(token, {
          depositRequestId: craft.requestId,
          depositSignedTx: bytesToBase64(signed),
          userPubkey: current.address,
          inputMint: params.mint,
          inputAmount: craft.amountRaw,
          orderCount: params.rounds,
          intervalSeconds: params.intervalSeconds,
          floorUsd: params.floorUsd,
        }),
      )
      setState((s) => ({ ...s, phase: 'success', result }))
    } catch (error) {
      const declined = isUserRejection(error)
      setState((s) => ({ ...s, phase: 'error', error: declined ? 'You declined in your wallet. Nothing was sent.' : describe(error, 'The schedule could not be created.'), declined }))
    }
  }, [latest, state])

  return { ...state, prepare, confirm, reset }
}

export type CancelPhase = 'idle' | 'working' | 'review' | 'signing' | 'confirming' | 'done' | 'error'

interface CancelState {
  phase: CancelPhase
  order: ScheduleOrder | null
  transaction: string | null
  requestId: string | null
  refundAmount: string | null
  verification: Verification | null
  txSignature: string | null
  error: string | null
}

const CANCEL_INITIAL: CancelState = { phase: 'idle', order: null, transaction: null, requestId: null, refundAmount: null, verification: null, txSignature: null, error: null }

/** Your schedules, and cancelling one. Cancelling returns the tokens that have not been sold yet. */
export function useSchedules(signers: Signers | null) {
  const latest = useLatest(signers)
  const [orders, setOrders] = useState<ScheduleOrder[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [listError, setListError] = useState<string | null>(null)
  const [cancelState, setCancelState] = useState<CancelState>(CANCEL_INITIAL)

  const load = useCallback(async () => {
    const current = latest.current
    if (!current) return
    setLoading(true)
    setListError(null)
    try {
      const result = await withSession(current, (token) => scheduleApi.orders(token, 'active'))
      setOrders(result.orders)
    } catch (error) {
      setListError(describe(error, 'Could not load your schedules.'))
    } finally {
      setLoading(false)
    }
  }, [latest])

  const startCancel = useCallback(
    async (order: ScheduleOrder) => {
      const current = latest.current
      if (!current) return
      setCancelState({ ...CANCEL_INITIAL, phase: 'working', order })
      try {
        const response = await withSession(current, (token) => scheduleApi.cancel(token, order.id))
        const verification = await verifyWithdrawal({ transactionBase64: response.transaction, taker: current.address, mint: order.inputMint })
        setCancelState({
          ...CANCEL_INITIAL,
          phase: 'review',
          order,
          transaction: response.transaction,
          requestId: response.requestId,
          refundAmount: response.refundAmount ?? null,
          verification,
        })
      } catch (error) {
        setCancelState({ ...CANCEL_INITIAL, phase: 'error', order, error: describe(error, 'Could not start the cancellation.') })
      }
    },
    [latest],
  )

  const confirmCancel = useCallback(async () => {
    const current = latest.current
    const { order, transaction, requestId, verification } = cancelState
    if (!current || !order || !transaction || !requestId) return
    if (!verification || verification.blocked) {
      setCancelState((s) => ({ ...s, phase: 'error', error: 'The withdrawal did not pass the safety checks, so it was not sent to your wallet.' }))
      return
    }
    setCancelState((s) => ({ ...s, phase: 'signing', error: null }))
    try {
      const signed = await current.signTransaction(base64ToBytes(transaction))
      setCancelState((s) => ({ ...s, phase: 'confirming' }))
      const result = await withSession(current, (token) => scheduleApi.confirmCancel(token, order.id, { signedTransaction: bytesToBase64(signed), cancelRequestId: requestId }))
      setCancelState((s) => ({ ...s, phase: 'done', txSignature: result.txSignature }))
      void load()
    } catch (error) {
      const declined = isUserRejection(error)
      setCancelState((s) => ({ ...s, phase: 'error', error: declined ? 'You declined in your wallet. The schedule is paused until you finish cancelling or start again.' : describe(error, 'The withdrawal could not be confirmed.') }))
    }
  }, [latest, cancelState, load])

  const resetCancel = useCallback(() => setCancelState(CANCEL_INITIAL), [])

  return { orders, loading, listError, load, cancel: cancelState, startCancel, confirmCancel, resetCancel }
}
