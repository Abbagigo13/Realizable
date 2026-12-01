import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { cn } from '@/lib/cn'

export function CodeBlock({ code, language, className }: { code: string; language?: string; className?: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className={cn('overflow-hidden rounded-xl border border-hairline bg-raised', className)}>
      <div className="flex items-center justify-between border-b border-hairline px-4 py-2">
        <span className="label">{language ?? 'text'}</span>
        <button
          type="button"
          onClick={() => void copy()}
          className="mono -mr-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-2 text-[11px] text-muted transition-colors hover:text-ink"
          aria-label="Copy code"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="mono overflow-x-auto p-4 text-[12.5px] leading-relaxed text-ink/90">
        <code>{code}</code>
      </pre>
    </div>
  )
}
