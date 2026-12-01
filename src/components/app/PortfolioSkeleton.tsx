import { Skeleton } from '@/components/ui/Skeleton'

export function PortfolioSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Reading pools and prices for this address</span>
      <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
        <div className="rounded-2xl border border-hairline bg-raised/70 p-6 md:p-8">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="mt-5 h-16 w-3/4 md:h-20" />
          <div className="mt-8 grid grid-cols-2 gap-3">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
          <Skeleton className="mt-5 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-2/3" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex items-center gap-4 rounded-xl border border-hairline p-4">
              <Skeleton className="h-8 w-8 rounded-full" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="ml-auto h-4 w-24" />
              <Skeleton className="hidden h-4 w-24 sm:block" />
            </div>
          ))}
        </div>
      </div>
      <p className="mt-6 text-center text-[13px] text-subtle">Reading pools and prices. Large wallets take a little longer.</p>
    </div>
  )
}
