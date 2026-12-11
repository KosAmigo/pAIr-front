import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/auth'
import { footerLinks } from './homeButtons'

const LEGAL_LINKS = [
  { label: '이용약관', to: '/terms' },
  { label: '개인정보 처리방침', to: '/privacy' },
]

export default function HomeFooter() {
  const { signedIn, user } = useAuth()
  const groups = [
    { title: '바로가기', links: footerLinks(signedIn, user?.role) },
    { title: '도움', links: [{ label: '도움말과 FAQ', to: '/help' }] },
    { title: '약관', links: LEGAL_LINKS },
  ]
  return (
    <footer className="relative z-10 border-t border-line bg-panel/70 backdrop-blur">
      <div className="mx-auto flex max-w-[1264px] flex-wrap items-center gap-x-10 gap-y-5 px-8 py-8">
        <div className="flex items-center gap-4">
          <p aria-hidden className="pointer-events-none font-mono text-[40px] leading-none font-semibold tracking-[-0.06em] select-none">
            <span className="text-line-strong">p</span>
            <span className="text-brand-gradient">AI</span>
            <span className="text-line-strong">r</span>
          </p>
          <p className="text-[14px] leading-5 text-text-muted">
            <b className="font-semibold text-text">AI와 일하는 방식까지 평가합니다</b>
            <br />
            결과물과 풀이 과정을 함께 보는 AI 활용 역량 진단
          </p>
        </div>
        <nav aria-label="바닥글" className="ml-auto flex flex-wrap items-center gap-x-6 gap-y-3">
          {groups.map((g, gi) => (
            <ul key={g.title} aria-label={g.title} className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {gi > 0 && <li aria-hidden className="mr-1 h-4 w-px bg-line-strong" />}
              {g.links.map((l) => (
                <li key={l.label}>
                  <Link to={l.to} className="text-[14px] font-medium text-text-muted transition-colors duration-150 hover:text-text">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          ))}
        </nav>
      </div>
    </footer>
  )
}
