import { useEffect, useState } from 'react'
import { Pause, Radio, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import type { LiveStatus } from '@/hooks/useLiveWatch'

interface Props {
  watching: boolean
  status: LiveStatus
  count: number
  maxSeconds: number | null
  startedAt: number | null
  onStart: () => void
  onStop: () => void
  onResume: () => void
}

const LABEL: Record<LiveStatus, string> = {
  off: 'Off',
  connecting: 'Connecting',
  live: 'Live',
  reconnecting: 'Reconnecting',
  ended: 'Paused',
  unavailable: 'Unavailable',
}

function clock(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function LiveBar({ watching, status, count, maxSeconds, startedAt, onStart, onStop, onResume }: Props) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!watching || status === 'ended') return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [watching, status])

  const left = watching && maxSeconds && startedAt ? Math.max(0, maxSeconds - Math.floor((now - startedAt) / 1000)) : null
  const live = status === 'live'

  return (
    <section aria-label="Live liquidity watch" className="rounded-2xl border border-hairline bg-raised/60 p-4 md:p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <span className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border', live ? 'border-success/40 text-success' : 'border-white/12 text-subtle')}>
            <Radio className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <p className="flex items-center gap-2 text-[15px] font-medium text-ink">
              Live liquidity watch
              <span
                className={cn(
                  'mono inline-flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-[0.08em]',
                  live ? 'text-success' : status === 'reconnecting' || status === 'connecting' ? 'text-ember' : 'text-subtle',
                )}
                role="status"
              >
                <span className={cn('h-1.5 w-1.5 rounded-full bg-current', live && 'animate-pulse')} aria-hidden />
                {LABEL[status]}
                {left !== null && status !== 'unavailable' && <span className="num text-subtle">· {clock(left)} left</span>}
              </span>
            </p>
            <p className="mt-1 max-w-[56ch] text-[13px] leading-relaxed text-muted">
              {watching
                ? `Streaming prices and pool liquidity for your ${count} largest tokens. Values below update live.`
                : `Stream live prices and pool liquidity for your ${count} largest tokens and get an alert if liquidity drops. Uses API credits while on, and stops after 10 minutes.`}
            </p>
          </div>
        </div>

        {!watching ? (
          <Button onClick={onStart} disabled={count === 0}>
            <Radio className="h-4 w-4" aria-hidden />
            Watch live
          </Button>
        ) : status === 'ended' ? (
          <Button onClick={onResume}>
            <RotateCcw className="h-4 w-4" aria-hidden />
            Resume
          </Button>
        ) : (
          <Button variant="secondary" onClick={onStop}>
            <Pause className="h-4 w-4" aria-hidden />
            Stop
          </Button>
        )}
      </div>
      {status === 'unavailable' && watching && (
        <p role="alert" className="mt-4 rounded-lg border border-danger/30 bg-danger/[0.06] px-3 py-2.5 text-[13px] text-danger">
          The live stream is not available. Check that the server is running and that your plan includes the WebSocket.
        </p>
      )}
      {status === 'ended' && (
        <p className="mt-4 text-[13px] text-muted">Paused after the time limit to save API credits. Resume to keep watching.</p>
      )}
    </section>
  )
}
