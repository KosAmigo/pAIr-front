import { useId, useState } from 'react'
import { Check, ChevronRight, Flag, Link2 } from 'lucide-react'
import { cx } from '../../components/cx'
import { RequirementsView } from '../../components/RequirementsView'
import {
  checksKey, isHighPriority, linkOpenable, parseChecks, serializeChecks, statusTone, ticketMeta, toggleCheck,
  type StatusTone, type Ticket,
} from '../../data/ticketModel'

const TONE: Record<StatusTone, string> = {
  brand: 'bg-brand-dim text-brand',
  caution: 'bg-caution/10 text-caution',
  signal: 'bg-signal/10 text-signal',
  muted: 'bg-panel-raised text-text-muted',
}

/** 수용 기준 체크. 응시 중 이 브라우저에만 저장하고 채점에는 쓰지 않는다 */
function useChecks(sessionId: string, ticket: Ticket) {
  const key = checksKey(sessionId, ticket.key)
  const count = ticket.acceptance.length
  const [checks, setChecks] = useState(() => parseChecks(safeGet(key), count))
  const toggle = (i: number) =>
    setChecks((prev) => {
      const next = toggleCheck(prev, i)
      try {
        localStorage.setItem(key, serializeChecks(next))
      } catch {
        // 저장이 막혀도 화면 체크는 유지한다
      }
      return next
    })
  return { checks, toggle }
}
const safeGet = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function TicketCard({
  ticket, sessionId, requirements, files, onOpenLink,
}: {
  ticket: Ticket
  sessionId: string
  requirements: readonly string[]
  files: readonly string[]
  onOpenLink: (path: string) => void
}) {
  const { checks, toggle } = useChecks(sessionId, ticket)
  const [memoOpen, setMemoOpen] = useState(false)
  const memoId = useId()
  const done = checks.filter(Boolean).length
  const meta = ticketMeta(ticket)

  return (
    <article data-testid="ticket-card" className="fade-in mt-1 overflow-hidden rounded-xl border border-line bg-panel shadow-[0_1px_2px_rgb(0_0_0/0.04),0_4px_14px_rgb(0_0_0/0.05)]">
      <header className="border-b border-line bg-panel-raised/50 px-4 pt-3 pb-3">
        <div className="flex items-center gap-2">
          <span data-testid="ticket-key" className="tnum rounded-md bg-brand px-1.5 py-0.5 font-mono text-[12px] font-bold text-white">{ticket.key}</span>
          {ticket.status && (
            <span data-testid="ticket-status" className={cx('rounded-full px-2 py-0.5 text-[12px] font-bold', TONE[statusTone(ticket.status)])}>
              {ticket.status}
            </span>
          )}
          {ticket.priority && (
            <span
              data-testid="ticket-priority"
              className={cx('ml-auto inline-flex items-center gap-1 text-[12px] font-bold', isHighPriority(ticket.priority) ? 'text-alert' : 'text-text-muted')}
            >
              <Flag size={12} aria-hidden /> {ticket.priority}
            </span>
          )}
        </div>
        <h2 className="mt-2 text-h3 font-bold break-keep text-text">{ticket.title}</h2>
        {meta.length > 0 && (
          <dl data-testid="ticket-meta" className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
            {meta.map((m) => (
              <div key={m.label} className="flex gap-1.5">
                <dt className="text-text-faint">{m.label}</dt>
                <dd className="font-semibold text-text">{m.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </header>

      <div className="space-y-5 px-4 py-4">
        {ticket.background.length > 0 && (
          <section aria-labelledby={`${memoId}-bg`}>
            <h3 id={`${memoId}-bg`} className="label">배경</h3>
            {ticket.background.map((p) => (
              <p key={p} className="mt-2 text-[15px] leading-6 break-keep text-text">{p}</p>
            ))}
          </section>
        )}

        {ticket.acceptance.length > 0 && (
          <section aria-labelledby={`${memoId}-ac`}>
            <div className="flex items-baseline justify-between">
              <h3 id={`${memoId}-ac`} className="label">수용 기준</h3>
              <span className="tnum font-mono text-[12px] text-text-faint" aria-live="polite">{done}/{ticket.acceptance.length}</span>
            </div>
            <ul className="mt-2 space-y-1" data-testid="ticket-acceptance">
              {ticket.acceptance.map((a, i) => (
                <li key={a}>
                  <label className="group flex cursor-pointer items-start gap-2.5 rounded-md px-1.5 py-1.5 hover:bg-panel-raised/60">
                    <input type="checkbox" checked={checks[i] ?? false} onChange={() => toggle(i)} className="peer sr-only" />
                    <span
                      aria-hidden
                      className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-md border border-line-strong bg-panel text-white transition-[background-color,border-color,transform] duration-150 ease-out group-active:scale-95 peer-checked:border-brand peer-checked:bg-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand motion-reduce:transition-none [&>svg]:scale-50 [&>svg]:opacity-0 peer-checked:[&>svg]:scale-100 peer-checked:[&>svg]:opacity-100 [&>svg]:transition-[opacity,transform] [&>svg]:duration-150"
                    >
                      <Check size={14} strokeWidth={3} />
                    </span>
                    <span className={cx('text-[15px] leading-6 break-keep transition-colors duration-150', checks[i] ? 'text-text-muted line-through decoration-text-faint' : 'text-text')}>
                      {a}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <p className="mt-1 px-1.5 text-[12px] text-text-faint">내 확인용 표시입니다. 채점에는 쓰이지 않습니다</p>
          </section>
        )}

        {ticket.links.length > 0 && (
          <section aria-labelledby={`${memoId}-ln`}>
            <h3 id={`${memoId}-ln`} className="label">연결된 자료</h3>
            <ul className="mt-2 flex flex-col gap-1.5" data-testid="ticket-links">
              {ticket.links.map((p) => {
                const ok = linkOpenable(p, files)
                return (
                  <li key={p}>
                    <button
                      type="button"
                      disabled={!ok}
                      onClick={() => onOpenLink(p)}
                      title={ok ? `${p} 열기` : '파일 목록에 없는 자료입니다'}
                      className="inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-md border border-line bg-panel-raised/50 px-2.5 py-1.5 text-left font-mono text-[13px] font-semibold text-brand transition-[background-color,border-color,transform] duration-150 ease-out hover:border-brand/50 hover:bg-brand-dim active:scale-[0.98] disabled:cursor-not-allowed disabled:text-text-faint disabled:hover:border-line disabled:hover:bg-panel-raised/50 motion-reduce:transition-none"
                    >
                      <Link2 size={14} className="shrink-0" aria-hidden />
                      <span className="min-w-0 break-all">{p}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {requirements.length > 0 && (
          <section className="border-t border-line pt-3">
            <button
              type="button"
              aria-expanded={memoOpen}
              aria-controls={memoId}
              onClick={() => setMemoOpen((v) => !v)}
              className="flex min-h-9 w-full items-center gap-1.5 rounded-md text-left text-[14px] font-bold text-text-muted transition-colors duration-150 hover:text-text"
            >
              <ChevronRight size={16} aria-hidden className={cx('transition-transform duration-150 motion-reduce:transition-none', memoOpen && 'rotate-90')} />
              기술 메모
              <span className="ml-1 text-[12px] font-normal text-text-faint">입력 형식, 출력 형식, 예시</span>
            </button>
            <div id={memoId} hidden={!memoOpen} className="fade-in pt-2" data-testid="ticket-tech-memo">
              {memoOpen && <RequirementsView lines={requirements} className="mt-1" />}
            </div>
          </section>
        )}
      </div>
    </article>
  )
}
