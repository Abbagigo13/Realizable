import { SiteHeader } from '@/components/SiteHeader'
import { SiteFooter } from '@/components/SiteFooter'
import { Hero } from '@/components/landing/Hero'
import { LiveExamples } from '@/components/landing/LiveExamples'
import { Problem } from '@/components/landing/Problem'
import { HowItWorks } from '@/components/landing/HowItWorks'
import { Features } from '@/components/landing/Features'
import { Architecture } from '@/components/landing/Architecture'
import { Documentation } from '@/components/landing/Documentation'
import { ApiReference } from '@/components/landing/ApiReference'
import { GettingStarted } from '@/components/landing/GettingStarted'
import { Faq } from '@/components/landing/Faq'
import { ClosingBand } from '@/components/landing/ClosingBand'

export default function Landing() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="rails">
        <Hero />
        <LiveExamples />
        <Problem />
        <HowItWorks />
        <Features />
        <Architecture />
        <Documentation />
        <ApiReference />
        <GettingStarted />
        <Faq />
        <ClosingBand />
      </main>
      <SiteFooter />
    </>
  )
}
