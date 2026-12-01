import { useState } from 'react'
import { cn } from '@/lib/cn'

interface Props {
  src?: string | null
  symbol: string
  className?: string
}

/** Token image from Coingecko, with an initials fallback if it is missing or fails to load. */
export function TokenLogo({ src, symbol, className }: Props) {
  const [failed, setFailed] = useState(false)
  if (src && !failed) {
    return <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} className={cn('h-8 w-8 shrink-0 rounded-full bg-white/5 object-cover', className)} />
  }
  return (
    <span
      className={cn('mono flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/12 text-[11px] text-muted', className)}
      aria-hidden
    >
      {symbol.slice(0, 2).toUpperCase()}
    </span>
  )
}
