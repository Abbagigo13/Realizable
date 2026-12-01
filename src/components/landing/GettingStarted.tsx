import { Section } from '@/components/landing/Section'
import { CodeBlock } from '@/components/ui/CodeBlock'
import { Reveal } from '@/components/ui/Reveal'

const STEPS = [
  { title: 'Install', body: 'You need Bun installed.', code: 'bun install', language: 'bash' },
  {
    title: 'Add your key',
    body: 'Copy the example file and add your Coingecko API key. The key is read by the server only. Never commit it.',
    code: 'cp .env.example .env\n# then set COINGECKO_API_KEY in .env',
    language: 'bash',
  },
  { title: 'Run', body: 'Start the server, then the app, in two terminals.', code: 'bun run server\nbun run dev', language: 'bash' },
]

export function GettingStarted() {
  return (
    <Section id="start" label="Getting started" title="Run it yourself in three steps.">
      <ol className="space-y-8">
        {STEPS.map((step, i) => (
          <li key={step.title}>
            <Reveal className="grid gap-4 md:grid-cols-[260px_1fr] md:gap-10">
              <div>
                <p className="mono text-[12px] text-violet-soft">0{i + 1}</p>
                <h3 className="mt-2 text-xl font-medium text-ink">{step.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{step.body}</p>
              </div>
              <CodeBlock code={step.code} language={step.language} />
            </Reveal>
          </li>
        ))}
      </ol>
    </Section>
  )
}
