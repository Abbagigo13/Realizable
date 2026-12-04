import { useEffect, useRef, useState } from 'react'
import { Check, Download, Link2, Loader2, Share2, Text } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { renderCard, type CardSpec } from '@/lib/shareCard'
import { getShareBase } from '@/lib/share'

interface Props {
  /** App path to share, such as /app/wallet/ADDRESS. Built into a full link with the share base. */
  path: string
  summary: string
  fileName: string
  card: () => CardSpec
}

type Done = 'image' | 'link' | 'text' | null

/** Share a result as an image, a link or plain text. Nothing here sends your data anywhere. */
export function ShareMenu({ path, summary, fileName, card }: Props) {
  const [open, setOpen] = useState(false)
  const [base, setBase] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<Done>(null)
  const [error, setError] = useState<string | null>(null)
  const root = useRef<HTMLDivElement>(null)

  // The share base comes from the page that frames the app, so it is resolved once and kept.
  useEffect(() => {
    let live = true
    void getShareBase().then((value) => live && setBase(value))
    return () => {
      live = false
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const link = base ? `${base}${path}` : null

  function flash(kind: Done) {
    setDone(kind)
    setTimeout(() => setDone(null), 1800)
  }

  async function copy(text: string, kind: Done) {
    try {
      await navigator.clipboard.writeText(text)
      setError(null)
      flash(kind)
    } catch {
      setError('Your browser blocked copying. Select and copy the text yourself.')
    }
  }

  async function image(share: boolean) {
    setBusy(true)
    setError(null)
    try {
      const blob = await renderCard(card())
      const file = new File([blob], `${fileName}.png`, { type: 'image/png' })
      if (share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: summary, url: link ?? undefined })
      } else {
        const url = URL.createObjectURL(blob)
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = file.name
        anchor.click()
        URL.revokeObjectURL(url)
        flash('image')
      }
    } catch (failure) {
      if (!(failure instanceof DOMException && failure.name === 'AbortError')) setError('Could not make the image. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const item = 'flex min-h-[48px] w-full items-center gap-3 rounded-lg px-3 text-left text-sm text-ink transition-colors hover:bg-white/[0.06] disabled:opacity-40'

  return (
    <div ref={root} className="relative">
      <Button variant="secondary" className="w-full" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-haspopup="menu">
        <Share2 className="h-4 w-4" aria-hidden />
        Share this result
      </Button>
      {open && (
        <div role="menu" className="absolute inset-x-0 top-full z-20 mt-2 rounded-xl border border-hairline bg-raised p-1.5 shadow-2xl">
          <button type="button" role="menuitem" className={item} disabled={busy} onClick={() => void image(true)}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : done === 'image' ? <Check className="h-4 w-4 text-success" aria-hidden /> : <Download className="h-4 w-4 text-subtle" aria-hidden />}
            {typeof navigator.canShare === 'function' ? 'Share as image' : 'Download image'}
          </button>
          <button type="button" role="menuitem" className={item} disabled={!link} onClick={() => link && void copy(link, 'link')}>
            {done === 'link' ? <Check className="h-4 w-4 text-success" aria-hidden /> : <Link2 className="h-4 w-4 text-subtle" aria-hidden />}
            {done === 'link' ? 'Link copied' : 'Copy link'}
          </button>
          <button type="button" role="menuitem" className={item} onClick={() => void copy(link ? `${summary} ${link}` : summary, 'text')}>
            {done === 'text' ? <Check className="h-4 w-4 text-success" aria-hidden /> : <Text className="h-4 w-4 text-subtle" aria-hidden />}
            {done === 'text' ? 'Summary copied' : 'Copy summary'}
          </button>
          {error && (
            <p role="alert" className="px-3 py-2 text-[12.5px] text-danger">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
