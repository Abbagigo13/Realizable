import type { ReactNode } from 'react'
import { Reveal } from '@/components/ui/Reveal'
import { cn } from '@/lib/cn'

interface SectionProps {
  id?: string
  label: string
  title: ReactNode
  intro?: ReactNode
  children?: ReactNode
  className?: string
}

export function Section({ id, label, title, intro, children, className }: SectionProps) {
  return (
    <section id={id} className={cn('rule px-5 py-20 md:px-10 md:py-28', className)}>
      <Reveal>
        <p className="label flex items-center gap-2">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-violet" aria-hidden />
          {label}
        </p>
        <h2 className="display mt-5 max-w-[18ch] text-[40px] leading-[1.02] text-ink md:text-[60px]">{title}</h2>
        {intro && <p className="mt-6 max-w-[58ch] text-[17px] leading-relaxed text-muted">{intro}</p>}
      </Reveal>
      {children && <div className="mt-12 md:mt-16">{children}</div>}
    </section>
  )
}
