import { useCallback, useRef, useState } from 'react'
import { api, ApiError } from '@/lib/api'
import type { QuotePoint } from '@/lib/quotes'

interface QuoteResponse {
  sizeUsd: number
  outputUsdc: number
  priceImpactPct: number | null
  router: string | null
}

export type QuoteRunStatus = 'idle' | 'running' | 'done' | 'error'

/**
 * Asks the server for real route quotes one size at a time, so each point can be drawn as soon as it arrives.
 * Quote calls are spaced out on the server to respect Jupiter's rate limit, so a full run takes several seconds.
 */
export function useJupiterQuotes(mint: string) {
  const [points, setPoints] = useState<QuotePoint[]>([])
  const [status, setStatus] = useState<QuoteRunStatus>('idle')
  const [total, setTotal] = useState(0)
  const [message, setMessage] = useState<string | null>(null)
  const runId = useRef(0)

  const run = useCallback(
    async (sizes: number[]) => {
      const id = (runId.current += 1)
      setPoints([])
      setMessage(null)
      setTotal(sizes.length)
      setStatus('running')
      let skipped = 0
      for (const sizeUsd of sizes) {
        if (runId.current !== id) return
        try {
          const quote = await api<QuoteResponse>(`/quote?mint=${encodeURIComponent(mint)}&sizeUsd=${sizeUsd}`)
          if (runId.current !== id) return
          if (quote.priceImpactPct === null) {
            skipped += 1
            continue
          }
          setPoints((previous) => [...previous, { sizeUsd: quote.sizeUsd, impactPct: quote.priceImpactPct!, outputUsdc: quote.outputUsdc, router: quote.router }])
        } catch (error) {
          if (error instanceof ApiError && error.kind === 'rate_limited') {
            setStatus('error')
            setMessage('The quote service is rate limiting requests. Try again in a minute.')
            return
          }
          skipped += 1
        }
      }
      if (runId.current !== id) return
      setStatus('done')
      if (skipped > 0) setMessage(`${skipped} of ${sizes.length} sizes had no route, so they are left out.`)
    },
    [mint],
  )

  return { points, status, total, message, run }
}
