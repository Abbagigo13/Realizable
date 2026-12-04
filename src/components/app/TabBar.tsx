import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { BookOpen, Landmark, Search, Wallet, type LucideIcon } from 'lucide-react'
import { getLastAddress } from '@/lib/lastAddress'
import { isSolanaAddress } from '@/lib/solana'
import { cn } from '@/lib/cn'

interface Tab {
  to: string
  label: string
  icon: LucideIcon
  active: boolean
}

/** Bottom navigation for phones. Shown on the app and docs routes only. */
export function TabBar() {
  const { pathname, search } = useLocation()
  const visible = pathname.startsWith('/app') || pathname.startsWith('/docs')

  useEffect(() => {
    // Lets the stylesheet lift the Arc Studio badge above the bar.
    document.body.classList.toggle('has-tabbar', visible)
    return () => document.body.classList.remove('has-tabbar')
  }, [visible])

  if (!visible) return null

  const fromRoute = pathname.match(/^\/app\/wallet\/([^/]+)/)?.[1] ?? new URLSearchParams(search).get('wallet')
  const last = fromRoute && isSolanaAddress(fromRoute) ? fromRoute : getLastAddress()
  const tabs: Tab[] = [
    { to: '/app', label: 'Analyze', icon: Search, active: pathname === '/app' },
    { to: '/app/treasury', label: 'Treasury', icon: Landmark, active: pathname.startsWith('/app/treasury') },
    {
      to: last ? `/app/wallet/${last}` : '/app',
      label: 'Holdings',
      icon: Wallet,
      active: pathname.startsWith('/app/wallet') || pathname.startsWith('/app/token'),
    },
    { to: '/docs', label: 'Docs', icon: BookOpen, active: pathname.startsWith('/docs') },
  ]

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {tabs.map((tab) => (
          <li key={tab.label}>
            <Link
              to={tab.to}
              aria-current={tab.active ? 'page' : undefined}
              className={cn(
                'flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
                tab.active ? 'text-ink' : 'text-subtle hover:text-muted',
              )}
            >
              <tab.icon className={cn('h-5 w-5', tab.active && 'text-violet-soft')} aria-hidden />
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
