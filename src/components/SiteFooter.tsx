import { Link } from 'react-router-dom'
import { Wordmark } from '@/components/Wordmark'

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { href: '/#how', label: 'How it works' },
      { href: '/#features', label: 'Features' },
      { href: '/#architecture', label: 'Architecture' },
    ],
  },
  {
    title: 'Developers',
    links: [
      { href: '/docs', label: 'Documentation' },
      { href: '/#api', label: 'API reference' },
      { href: '/#start', label: 'Getting started' },
      { href: '/#faq', label: 'FAQ' },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer className="rule">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-12 md:grid-cols-[1.5fr_1fr_1fr] md:px-8">
        <div className="max-w-sm">
          <Wordmark />
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Realizable estimates what Solana tokens could really be sold for, not just what a price feed says they are worth.
          </p>
        </div>
        {COLUMNS.map((column) => (
          <div key={column.title}>
            <p className="label">{column.title}</p>
            <ul className="mt-4 space-y-1">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link to={link.href} className="inline-flex min-h-[44px] items-center text-sm text-muted transition-colors hover:text-ink">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="rule">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-2 px-5 py-6 text-[12px] text-subtle md:flex-row md:items-center md:justify-between md:px-8">
          <span>
            Data by{' '}
            <a href="https://www.coingecko.com/en/api" target="_blank" rel="noopener noreferrer" className="text-muted underline decoration-white/20 underline-offset-4 hover:text-ink">
              Coingecko API
            </a>
          </span>
          <span>Built for the Long Tail hackathon on Solana. Estimates only. Not financial advice.</span>
        </div>
      </div>
    </footer>
  )
}
