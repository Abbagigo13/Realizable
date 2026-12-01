import type { ReactNode } from 'react'
import { AlertTriangle, Inbox, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

interface Props {
  tone?: 'neutral' | 'danger'
  icon?: LucideIcon
  title: string
  body: ReactNode
  actions?: ReactNode
}

export function StateCard({ tone = 'neutral', icon, title, body, actions }: Props) {
  const Icon = icon ?? (tone === 'danger' ? AlertTriangle : Inbox)
  return (
    <div
      role={tone === 'danger' ? 'alert' : undefined}
      className={cn(
        'mx-auto flex max-w-[520px] flex-col items-center rounded-2xl border px-6 py-12 text-center md:px-10',
        tone === 'danger' ? 'border-danger/30 bg-danger/[0.05]' : 'border-hairline bg-raised/60',
      )}
    >
      <span className={cn('flex h-12 w-12 items-center justify-center rounded-full border', tone === 'danger' ? 'border-danger/40 text-danger' : 'border-white/12 text-violet-soft')}>
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <h2 className="display mt-6 text-[30px] leading-tight text-ink">{title}</h2>
      <p className="mt-3 max-w-[40ch] text-[15px] leading-relaxed text-muted">{body}</p>
      {actions && <div className="mt-8 flex flex-wrap justify-center gap-3">{actions}</div>}
    </div>
  )
}
