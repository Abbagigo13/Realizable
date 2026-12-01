import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, ClipboardPaste } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { isSolanaAddress } from '@/lib/solana'

interface Props {
  initial?: string
  autoFocus?: boolean
  className?: string
  buttonLabel?: string
}

export function AddressInput({ initial = '', autoFocus, className, buttonLabel = 'Analyze' }: Props) {
  const navigate = useNavigate()
  const [value, setValue] = useState(initial)
  const [error, setError] = useState<string | null>(null)

  function submit(event: FormEvent) {
    event.preventDefault()
    const address = value.trim()
    if (!address) {
      setError('Paste a Solana wallet or treasury address.')
      return
    }
    if (!isSolanaAddress(address)) {
      setError('That does not look like a Solana address. It should be 32 to 44 letters and numbers.')
      return
    }
    setError(null)
    void navigate(`/app/wallet/${address}`)
  }

  async function paste() {
    try {
      const text = await navigator.clipboard.readText()
      setValue(text.trim())
      setError(null)
    } catch {
      setError('Your browser blocked clipboard access. Paste the address into the field instead.')
    }
  }

  return (
    <form onSubmit={submit} className={cn('w-full', className)} noValidate>
      <label htmlFor="address-input" className="sr-only">
        Solana wallet or treasury address
      </label>
      <div
        className={cn(
          'flex flex-col gap-2 rounded-[28px] border bg-raised/80 p-2 backdrop-blur transition-colors sm:flex-row sm:items-center sm:rounded-full',
          error ? 'border-danger/60' : 'border-white/12 focus-within:border-violet-soft/70',
        )}
      >
        <input
          id="address-input"
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            if (error) setError(null)
          }}
          autoFocus={autoFocus}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          inputMode="text"
          placeholder="Paste a Solana wallet or treasury address"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'address-error' : undefined}
          className="mono min-h-[48px] min-w-0 flex-1 rounded-full bg-transparent px-4 text-[13px] text-ink outline-none placeholder:text-subtle"
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void paste()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm text-muted transition-colors hover:text-ink"
          >
            <ClipboardPaste className="h-4 w-4" aria-hidden />
            Paste
          </button>
          <Button type="submit" size="lg" className="flex-1 sm:flex-none">
            {buttonLabel}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </div>
      {error && (
        <p id="address-error" role="alert" className="mt-3 px-4 text-[13px] text-danger">
          {error}
        </p>
      )}
    </form>
  )
}
