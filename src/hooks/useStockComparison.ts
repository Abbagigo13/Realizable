import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { StockComparison } from '@/lib/types'

export function useStockComparison(mint: string, enabled: boolean) {
  return useQuery({
    queryKey: ['stock', mint],
    queryFn: () => api<StockComparison>(`/stock/${encodeURIComponent(mint)}`),
    enabled,
    retry: false,
    staleTime: 5 * 60_000,
  })
}
