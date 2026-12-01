import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/cn'

/** A percent change with an arrow, so direction never depends on color alone. */
export function Change({ value, className }: { value: number | null; className?: string }) {
  if (value === null) return <span className={cn('text-subtle', className)}>n/a</span>
  const up = value >= 0
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cn('num inline-flex items-center gap-0.5', up ? 'text-success' : 'text-danger', className)}>
      <Icon className="h-3 w-3" aria-hidden />
      {Math.abs(value).toFixed(1)}%
      <span className="sr-only">{up ? ' up' : ' down'} in 24 hours</span>
    </span>
  )
}
