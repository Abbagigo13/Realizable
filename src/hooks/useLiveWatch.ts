import { useEffect, useRef, useState } from 'react'
import { API_BASE } from '@/lib/api'
import { checkLiquidity, type AlertMemory, type LiquidityAlert, type Tick } from '@/lib/live'

export type LiveStatus = 'off' | 'connecting' | 'live' | 'reconnecting' | 'ended' | 'unavailable'

const MAX_ALERTS = 30

interface Options {
  /** Stream addresses to watch (up to 5). */
  mints: string[]
  /** Symbol for each stream address, used in alert text. */
  symbols: Record<string, string>
  enabled: boolean
  /** Change this number to start a fresh session, for example to resume after a time limit. */
  session?: number
}

export function useLiveWatch({ mints, symbols, enabled, session = 0 }: Options) {
  const [status, setStatus] = useState<LiveStatus>('off')
  const [ticks, setTicks] = useState<Record<string, Tick>>({})
  const [alerts, setAlerts] = useState<LiquidityAlert[]>([])
  const [maxSeconds, setMaxSeconds] = useState<number | null>(null)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const memory = useRef<Record<string, AlertMemory>>({})
  const symbolsRef = useRef(symbols)

  useEffect(() => {
    symbolsRef.current = symbols
  }, [symbols])

  const key = mints.join(',')

  useEffect(() => {
    if (!enabled || key === '') return
    memory.current = {}
    const source = new EventSource(`${API_BASE}/stream?mints=${encodeURIComponent(key)}`)

    source.addEventListener('status', (event) => {
      const data = JSON.parse((event as MessageEvent<string>).data) as { state: LiveStatus; maxSeconds?: number }
      setStatus(data.state)
      if (data.maxSeconds) {
        // The first status event of a session carries the time limit.
        setMaxSeconds(data.maxSeconds)
        setStartedAt(Date.now())
        setTicks({})
      }
    })

    source.addEventListener('tick', (event) => {
      const tick = JSON.parse((event as MessageEvent<string>).data) as Tick
      setTicks((previous) => ({ ...previous, [tick.mint]: tick }))
      const result = checkLiquidity(memory.current[tick.mint], tick, symbolsRef.current[tick.mint] ?? 'Token')
      if (!result) return
      memory.current[tick.mint] = result.memory
      const alert = result.alert
      if (alert) setAlerts((previous) => [alert, ...previous].slice(0, MAX_ALERTS))
    })

    source.addEventListener('end', () => {
      setStatus('ended')
      source.close()
    })

    source.onerror = () => {
      // The browser retries on its own. Show that, unless the stream was closed on purpose.
      if (source.readyState !== EventSource.CLOSED) setStatus('reconnecting')
      else setStatus('unavailable')
    }

    return () => source.close()
  }, [enabled, key, session])

  function clearAlerts() {
    setAlerts([])
  }

  return { status: enabled ? status : ('off' as LiveStatus), ticks: enabled ? ticks : {}, alerts, clearAlerts, maxSeconds, startedAt }
}
