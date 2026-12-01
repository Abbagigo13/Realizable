import { useId, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Plus } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface AccordionItem {
  question: string
  answer: ReactNode
}

function Row({ item, open, onToggle }: { item: AccordionItem; open: boolean; onToggle: () => void }) {
  const id = useId()
  return (
    <div className="border-b border-hairline">
      <h3>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={id}
          className="flex min-h-[64px] w-full items-center justify-between gap-6 py-4 text-left"
        >
          <span className="text-[17px] font-medium text-ink">{item.question}</span>
          <Plus
            className={cn('h-5 w-5 shrink-0 text-subtle transition-transform duration-200', open && 'rotate-45 text-violet-soft')}
            aria-hidden
          />
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.25, 0.1, 0.25, 1] }}
            className="overflow-hidden"
          >
            <div className="max-w-[62ch] pb-6 text-[15px] leading-relaxed text-muted">{item.answer}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function Accordion({ items }: { items: AccordionItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0)
  return (
    <div className="border-t border-hairline">
      {items.map((item, index) => (
        <Row key={item.question} item={item} open={openIndex === index} onToggle={() => setOpenIndex(openIndex === index ? null : index)} />
      ))}
    </div>
  )
}
