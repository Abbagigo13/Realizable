import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Portfolio } from '@/lib/types'

export function usePortfolio(address: string) {
  return useQuery({
    queryKey: ['portfolio', address],
    queryFn: () => api<Portfolio>(`/portfolio/${encodeURIComponent(address)}`),
    retry: false,
    staleTime: 30_000,
  })
}
