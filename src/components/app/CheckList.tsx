import { CheckCircle2, ShieldAlert, TriangleAlert, XCircle } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { Verification } from '@/lib/txVerify'

/** What the safety checks found in a transaction, one line each, with the outcome never shown by color alone. */
export function CheckList({ verification, heading = 'Checked before you sign' }: { verification: Verification | null; heading?: string }) {
  return (
    <section aria-label="Safety checks" className="rounded-xl border border-hairline bg-bg p-4">
      <p className="flex items-center gap-2 text-[14px] font-medium text-ink">
        <ShieldAlert className="h-4 w-4 text-violet-soft" aria-hidden />
        {heading}
      </p>
      <ul className="mt-3 space-y-2.5">
        {verification?.checks.map((check) => (
          <li key={check.id} className="flex items-start gap-2.5 text-[13px] leading-relaxed">
            {check.status === 'pass' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-label="Passed" />
            ) : check.status === 'warn' ? (
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-ember" aria-label="Needs review" />
            ) : (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-label="Failed" />
            )}
            <span>
              <span className={cn('font-medium', check.status === 'fail' ? 'text-danger' : check.status === 'warn' ? 'text-ember' : 'text-ink')}>{check.title}.</span>{' '}
              <span className="text-muted">{check.detail}</span>
            </span>
          </li>
        ))}
      </ul>
      {verification?.blocked && (
        <p role="alert" className="mt-3 rounded-lg border border-danger/30 bg-danger/[0.06] px-3 py-2.5 text-[13px] leading-relaxed text-danger">
          Do not sign this. The transaction did something it should not need to do, so it was not sent to your wallet. Start again, and if this keeps happening, stop and report it.
        </p>
      )}
      <p className="mt-3 text-[12px] leading-relaxed text-subtle">These checks reduce risk but do not replace your wallet. Read the amounts and accounts in its approval screen too.</p>
    </section>
  )
}
