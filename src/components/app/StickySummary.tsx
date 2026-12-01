import { AnimatePresence, motion } from 'framer-motion'
import { cn } from '@/lib/cn'

export interface SummaryItem {
  label: string
  value: string
  tone?: 'ink' | 'ember' | 'violet'
}

const TONE = { ink: 'text-ink', ember: 'text-ember', violet: 'text-violet-soft' }

/** A slim bar under the header on phones that keeps the key numbers in view while you scroll. */
export function StickySummary({ visible, title, live, items }: { visible: boolean; title?: string; live?: boolean; items: SummaryItem[] }) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          aria-label="Summary"
          className="fixed inset-x-0 top-16 z-30 border-b border-hairline bg-bg/90 backdrop-blur-md md:hidden"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18 }}
        >
          <div className="mx-auto flex max-w-md items-center gap-4 px-5 py-2.5">
            {(title || live) && (
              <p className="mono flex shrink-0 items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-ink">
                {live && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-success" aria-hidden />}
                {title}
              </p>
            )}
            <dl className="flex min-w-0 flex-1 justify-end gap-5">
              {items.map((item) => (
                <div key={item.label} className="min-w-0 text-right">
                  <dt className="label text-[9.5px]">{item.label}</dt>
                  <dd className={cn('num truncate text-[15px] font-medium', TONE[item.tone ?? 'ink'])}>{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
