import { useEffect } from 'react'
import { MotionConfig } from 'framer-motion'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Landing from '@/pages/Landing'
import AppHome from '@/pages/AppHome'
import Treasury from '@/pages/Treasury'
import Wallet from '@/pages/Wallet'
import Token from '@/pages/Token'
import Docs from '@/pages/Docs'
import { TabBar } from '@/components/app/TabBar'
import { warmUp } from '@/lib/api'
import { SolanaWalletProvider } from '@/lib/wallet'

function ScrollManager() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView()
    } else {
      window.scrollTo(0, 0)
    }
  }, [pathname, hash])
  return null
}

export default function App() {
  useEffect(() => {
    warmUp()
  }, [])

  return (
    <MotionConfig reducedMotion="user">
    <SolanaWalletProvider>
    <BrowserRouter>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <ScrollManager />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/docs" element={<Docs />} />
        <Route path="/docs/:slug" element={<Docs />} />
        <Route path="/app" element={<AppHome />} />
        <Route path="/app/treasury" element={<Treasury />} />
        <Route path="/app/wallet/:address" element={<Wallet />} />
        <Route path="/app/token/:mint" element={<Token />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <TabBar />
    </BrowserRouter>
    </SolanaWalletProvider>
    </MotionConfig>
  )
}
