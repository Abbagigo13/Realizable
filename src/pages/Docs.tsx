import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ChevronDown } from 'lucide-react'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { Reveal } from '@/components/ui/Reveal'
import { cn } from '@/lib/cn'
import { DOCS, findDoc } from '@/content/docs'

function Nav({ active }: { active?: string }) {
  return (
    <nav aria-label="Documentation">
      <p className="label mb-3">Documentation</p>
      <ul className="space-y-1">
        <li>
          <Link
            to="/docs"
            aria-current={!active ? 'page' : undefined}
            className={cn('flex min-h-[44px] items-center rounded-lg px-3 text-sm transition-colors', !active ? 'bg-white/[0.06] text-ink' : 'text-muted hover:text-ink')}
          >
            Overview
          </Link>
        </li>
        {DOCS.map((doc) => (
          <li key={doc.slug}>
            <Link
              to={`/docs/${doc.slug}`}
              aria-current={active === doc.slug ? 'page' : undefined}
              className={cn('flex min-h-[44px] items-center rounded-lg px-3 text-sm transition-colors', active === doc.slug ? 'bg-white/[0.06] text-ink' : 'text-muted hover:text-ink')}
            >
              {doc.title}
            </Link>
          </li>
        ))}
        <li>
          <Link to="/#api" className="flex min-h-[44px] items-center rounded-lg px-3 text-sm text-muted transition-colors hover:text-ink">
            API reference
          </Link>
        </li>
        <li>
          <Link to="/#start" className="flex min-h-[44px] items-center rounded-lg px-3 text-sm text-muted transition-colors hover:text-ink">
            Getting started
          </Link>
        </li>
      </ul>
    </nav>
  )
}

function Shell({ active, children }: { active?: string; children: React.ReactNode }) {
  const current = DOCS.find((d) => d.slug === active)
  return (
    <>
      <SiteHeader />
      <div className="mx-auto max-w-[1200px] px-5 pb-24 pt-8 md:px-8 md:pt-14">
        <details className="group mb-8 rounded-xl border border-hairline bg-raised/60 lg:hidden">
          <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between px-4 text-sm text-ink">
            {current?.title ?? 'Overview'}
            <ChevronDown className="h-4 w-4 text-subtle transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="border-t border-hairline p-3">
            <Nav active={active} />
          </div>
        </details>
        <div className="grid gap-12 lg:grid-cols-[240px_1fr]">
          <aside className="hidden lg:block">
            <div className="sticky top-24">
              <Nav active={active} />
            </div>
          </aside>
          <main id="main" className="min-w-0">
            {children}
          </main>
        </div>
      </div>
      <div className="pb-20 md:pb-0">
        <SiteFooter />
      </div>
    </>
  )
}

export default function Docs() {
  const { slug } = useParams()

  if (!slug) {
    return (
      <Shell>
        <Reveal>
          <p className="label">Documentation</p>
          <h1 className="display mt-4 text-[48px] leading-[1] text-ink md:text-[72px]">How the numbers are made.</h1>
          <p className="mt-5 max-w-[56ch] text-[17px] leading-relaxed text-muted">
            Plain guides to what Realizable calculates, where the data comes from, and where the estimates can be wrong.
          </p>
        </Reveal>
        <div className="mt-12 grid gap-4 md:grid-cols-2">
          {DOCS.map((doc) => (
            <Link
              key={doc.slug}
              to={`/docs/${doc.slug}`}
              className="group block rounded-xl border border-hairline bg-raised/50 p-6 transition-colors hover:border-white/20 hover:bg-white/[0.04]"
            >
              <doc.icon className="h-5 w-5 text-violet-soft" aria-hidden />
              <h2 className="mt-6 text-xl font-medium text-ink">{doc.title}</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{doc.summary}</p>
            </Link>
          ))}
        </div>
      </Shell>
    )
  }

  const doc = findDoc(slug)
  if (!doc) return <Navigate to="/docs" replace />
  const index = DOCS.findIndex((d) => d.slug === slug)
  const prev = DOCS[index - 1]
  const next = DOCS[index + 1]

  return (
    <Shell active={slug}>
      <article>
        <p className="label">Documentation</p>
        <h1 className="display mt-4 text-[44px] leading-[1] text-ink md:text-[64px]">{doc.title}</h1>
        <p className="mt-4 max-w-[56ch] text-[17px] leading-relaxed text-muted">{doc.summary}</p>

        <div className="mt-10 space-y-12">
          {doc.sections.map((section) => (
            <section key={section.id} id={section.id} className="rule pt-8">
              <h2 className="text-[22px] font-medium text-ink">{section.heading}</h2>
              <div className="mt-4 max-w-[68ch] space-y-4 text-[15.5px] leading-relaxed text-muted">{section.body}</div>
            </section>
          ))}
        </div>

        <nav aria-label="Pages" className="rule mt-16 flex flex-col gap-3 pt-8 sm:flex-row sm:justify-between">
          {prev ? (
            <Link to={`/docs/${prev.slug}`} className="inline-flex min-h-[44px] items-center gap-2 text-sm text-muted transition-colors hover:text-ink">
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {prev.title}
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link to={`/docs/${next.slug}`} className="inline-flex min-h-[44px] items-center gap-2 text-sm text-muted transition-colors hover:text-ink">
              {next.title}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          )}
        </nav>
      </article>
    </Shell>
  )
}
