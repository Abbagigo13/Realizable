import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { TokenReport } from '@/lib/types'

export function useTokenReport(mint: string) {
  return useQuery({
    queryKey: ['token', mint],
    queryFn: () => api<TokenReport>(`/token/${encodeURIComponent(mint)}`),
    retry: false,
    staleTime: 60_000,
  })
}
