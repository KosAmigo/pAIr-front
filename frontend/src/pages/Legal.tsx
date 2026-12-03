import { Link } from 'react-router-dom'
import { PRIVACY, TERMS, type LegalDoc } from '../legal/legalText'

function LegalPage({ doc, other }: { doc: LegalDoc; other: { label: string; to: string } }) {
  return (
    <div className="min-h-full bg-bg text-text">
      <header className="border-b border-line bg-panel/70">
        <div className="mx-auto flex max-w-[760px] items-center justify-between px-6 py-4">
          <Link to="/" className="font-mono text-[20px] font-semibold tracking-[-0.04em]" aria-label="pAIr 처음으로">
            p<span className="text-brand-gradient">AI</span>r
          </Link>
          <Link to={other.to} className="text-[14px] font-medium text-text-muted hover:text-text">
            {other.label}
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-[760px] px-6 py-10">
        <h1 className="text-[28px] font-semibold">{doc.title}</h1>
        <p className="mt-2 text-[14px] text-text-muted">시행일 {doc.version}</p>
        {doc.sections.map((s) => (
          <section key={s.title} className="mt-8">
            <h2 className="text-[18px] font-semibold">{s.title}</h2>
            {s.body.map((line) => (
              <p key={line} className="mt-2 text-[15px] leading-7 text-text-muted">
                {line}
              </p>
            ))}
          </section>
        ))}
      </main>
    </div>
  )
}

export function Terms() {
  return <LegalPage doc={TERMS} other={{ label: PRIVACY.title, to: '/privacy' }} />
}

export function Privacy() {
  return <LegalPage doc={PRIVACY} other={{ label: TERMS.title, to: '/terms' }} />
}
