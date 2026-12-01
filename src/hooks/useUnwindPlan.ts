import { useMutation } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { UnwindPlan } from '@/lib/types'

interface Input {
  mint: string
  sizeUsd: number
  maxImpactPct: number
}

export function useUnwindPlan() {
  return useMutation({
    mutationFn: (input: Input) =>
      api<UnwindPlan>('/unwind', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      }),
  })
}
