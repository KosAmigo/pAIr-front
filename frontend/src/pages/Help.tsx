import { Link } from 'react-router-dom'
import { FAQ } from '../help/faq'

/** 도움말과 FAQ: 로그인 없이 누구나. 항목은 눌러서 펼친다 */
export default function Help() {
  return (
    <div className="min-h-full bg-bg text-text">
      <header className="border-b border-line bg-panel/70">
        <div className="mx-auto flex max-w-[760px] items-center justify-between px-6 py-4">
          <Link to="/" className="font-mono text-[20px] font-semibold tracking-[-0.04em]" aria-label="pAIr 처음으로">
            p<span className="text-brand-gradient">AI</span>r
          </Link>
          <Link to="/" className="text-[14px] font-medium text-text-muted hover:text-text">
            처음으로
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-[760px] px-6 py-10">
        <h1 className="text-[28px] font-semibold">도움말·자주 묻는 질문</h1>
        <p className="mt-2 text-[14px] text-text-muted">찾는 내용이 없으면 시험을 안내한 기업 담당자에게 문의해 주세요.</p>
        {FAQ.map((group) => (
          <section key={group.title} className="mt-8" aria-label={group.title}>
            <h2 className="text-[18px] font-semibold">{group.title}</h2>
            <div className="mt-3 divide-y divide-line rounded-md border border-line bg-panel">
              {group.items.map((item) => (
                <details key={item.q} className="group px-4 py-3">
                  <summary className="cursor-pointer list-none text-[15px] font-medium marker:hidden">{item.q}</summary>
                  {item.a.map((line) => (
                    <p key={line} className="mt-2 text-[14px] leading-7 text-text-muted">
                      {line}
                    </p>
                  ))}
                </details>
              ))}
            </div>
          </section>
        ))}
      </main>
    </div>
  )
}
