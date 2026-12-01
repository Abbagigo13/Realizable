import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

type Tone = 'neutral' | 'violet' | 'ember' | 'success' | 'danger'

const tones: Record<Tone, string> = {
  neutral: 'border-white/12 text-muted',
  violet: 'border-violet/40 bg-violet/10 text-violet-soft',
  ember: 'border-ember/40 bg-ember/10 text-ember',
  success: 'border-success/35 bg-success/10 text-success',
  danger: 'border-danger/40 bg-danger/10 text-danger',
}

export function Tag({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'mono inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-medium uppercase tracking-[0.08em]',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}
