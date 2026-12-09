import { useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronRight, Expand, Flag, Link2, X } from 'lucide-react'
import { cx } from '../../components/cx'
import { RequirementsView } from '../../components/RequirementsView'
import { IconButton } from '../../components/ui'
import {
  checksKey,
  isHighPriority,
  linkOpenable,
  parseChecks,
  serializeChecks,
  statusTone,
  ticketMeta,
  toggleCheck,
  type StatusTone,
  type Ticket,
} from '../../data/ticketModel'

const TONE: Record<StatusTone, string> = {
  brand: 'bg-brand-dim text-brand',
  caution: 'bg-caution/10 text-caution',
  signal: 'bg-signal/10 text-signal',
  muted: 'bg-panel-raised text-text-muted',
}

/** 완료 조건 체크. 응시 중 이 브라우저에만 저장하고 채점에는 쓰지 않는다 */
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

type ViewProps = {
  ticket: Ticket
  requirements: readonly string[]
  files: readonly string[]
  onOpenLink: (path: string) => void
  checks: boolean[]
  toggle: (i: number) => void
  /** 기술 메모 탭 열기 */
  onShowMemo: () => void
  /** 넓게 보기 창 안이면 true. 배경을 접지 않고, 머리 고정과 넓게 보기 버튼이 없다 */
  wide?: boolean
  onExpand?: () => void
}

/** 티켓 본문. 좁은 패널과 넓게 보기 창이 같이 쓴다 */
function TicketView({ ticket, requirements, files, onOpenLink, checks, toggle, onShowMemo, wide, onExpand }: ViewProps) {
  const uid = useId()
  const [bgOpen, setBgOpen] = useState(false)
  const done = checks.filter(Boolean).length
  const meta = ticketMeta(ticket)
  const bgLong = ticket.background.length > 1 || ticket.background.join('').length > 110
  const bgFolded = !wide && bgLong && !bgOpen

  return (
    <article data-testid={wide ? 'ticket-card-wide' : 'ticket-card'} className={cx('break-keep', !wide && 'fade-in')}>
      <header className={cx('border-b border-line bg-panel pb-2.5', !wide && 'sticky -top-4 z-10 -mt-4 pt-4')}>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span
            data-testid="ticket-key"
            className="tnum shrink-0 rounded-md bg-brand px-1.5 py-0.5 font-mono text-[13px] font-bold whitespace-nowrap text-white"
          >
            {ticket.key}
          </span>
          {ticket.status && (
            <span
              data-testid="ticket-status"
              className={cx(
                'shrink-0 rounded-full px-2 py-0.5 text-[13px] font-bold whitespace-nowrap',
                TONE[statusTone(ticket.status)],
              )}
            >
              {ticket.status}
            </span>
          )}
          {ticket.priority && (
            <span
              data-testid="ticket-priority"
              className={cx(
                'inline-flex shrink-0 items-center gap-1 text-[13px] font-bold whitespace-nowrap',
                isHighPriority(ticket.priority) ? 'text-alert' : 'text-text-muted',
              )}
            >
              <Flag size={12} aria-hidden /> {ticket.priority}
            </span>
          )}
          {onExpand && (
            <IconButton label="넓게 보기" onClick={onExpand} className="-my-1 -mr-2 ml-auto">
              <Expand size={16} aria-hidden />
            </IconButton>
          )}
        </div>
        <h2 className="mt-1.5 text-[16px] leading-6 font-bold break-keep text-text">{ticket.title}</h2>
        {meta.length > 0 && (
          <dl data-testid="ticket-meta" className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[14px] leading-5">
            {meta.map((m) => (
              <div key={m.label} className="flex gap-1">
                <dt className="text-text-faint">{m.label}</dt>
                <dd className="font-semibold text-text">{m.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </header>

      <div className="space-y-3.5 py-3">
        {ticket.acceptance.length > 0 && (
          <section aria-labelledby={`${uid}-ac`}>
            <div className="flex items-baseline justify-between">
              <h3 id={`${uid}-ac`} className="label">
                완료 조건
              </h3>
              <span className="tnum font-mono text-[13px] text-text-faint" aria-live="polite">
                {done}/{ticket.acceptance.length}
              </span>
            </div>
            <ul className="mt-1 space-y-0.5" data-testid="ticket-acceptance">
              {ticket.acceptance.map((a, i) => (
                <li key={a}>
                  <label className="group relative flex cursor-pointer items-start gap-2 rounded-md px-1.5 py-1 hover:bg-panel-raised/60">
                    <input type="checkbox" checked={checks[i] ?? false} onChange={() => toggle(i)} className="peer sr-only" />
                    <span
                      aria-hidden
                      className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-md border border-line-strong bg-panel text-white transition-[background-color,border-color,transform] duration-150 ease-out group-active:scale-95 peer-checked:border-brand peer-checked:bg-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand motion-reduce:transition-none [&>svg]:scale-50 [&>svg]:opacity-0 peer-checked:[&>svg]:scale-100 peer-checked:[&>svg]:opacity-100 [&>svg]:transition-[opacity,transform] [&>svg]:duration-150"
                    >
                      <Check size={14} strokeWidth={3} />
                    </span>
                    <span
                      className={cx(
                        'text-[14px] leading-6 break-keep transition-colors duration-150',
                        checks[i] ? 'text-text-muted line-through decoration-text-faint' : 'text-text',
                      )}
                    >
                      {a}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <p className="mt-0.5 px-1.5 text-[13px] text-text-faint">내 확인용 표시입니다. 채점에는 쓰이지 않습니다</p>
          </section>
        )}

        {ticket.background.length > 0 && (
          <section aria-labelledby={`${uid}-bg`}>
            <h3 id={`${uid}-bg`} className="label">
              배경
            </h3>
            <div className={cx('mt-1', bgFolded && 'line-clamp-3')}>
              {ticket.background.map((p) => (
                <p key={p} className="text-[14px] leading-6 break-keep text-text [&+p]:mt-1.5">
                  {p}
                </p>
              ))}
            </div>
            {!wide && bgLong && (
              <button
                type="button"
                aria-expanded={bgOpen}
                onClick={() => setBgOpen((v) => !v)}
                className="mt-0.5 min-h-7 rounded-md text-[14px] font-bold text-brand hover:underline"
              >
                {bgOpen ? '접기' : '더 보기'}
              </button>
            )}
          </section>
        )}

        {ticket.links.length > 0 && (
          <section aria-labelledby={`${uid}-ln`}>
            <h3 id={`${uid}-ln`} className="label">
              연결된 자료
            </h3>
            <ul className="mt-1.5 flex flex-wrap gap-1.5" data-testid="ticket-links">
              {ticket.links.map((p) => {
                const ok = linkOpenable(p, files)
                return (
                  <li key={p} className="max-w-full">
                    <button
                      type="button"
                      disabled={!ok}
                      onClick={() => onOpenLink(p)}
                      title={ok ? `${p} 열기` : '파일 목록에 없는 자료입니다'}
                      className="inline-flex min-h-8 max-w-full items-center gap-1 rounded-full border border-line bg-panel-raised/50 px-2.5 py-1 text-left font-mono text-[13px] font-semibold text-brand transition-[background-color,border-color,transform] duration-150 ease-out hover:border-brand/50 hover:bg-brand-dim active:scale-[0.97] disabled:cursor-not-allowed disabled:text-text-faint disabled:hover:border-line disabled:hover:bg-panel-raised/50 motion-reduce:transition-none"
                    >
                      <Link2 size={13} className="shrink-0" aria-hidden />
                      <span className="min-w-0 break-all">{p}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {requirements.length > 0 && (
          <section className="border-t border-line pt-2">
            {wide ? (
              <div data-testid="ticket-tech-memo-wide">
                <h3 className="label">기술 메모</h3>
                <p className="text-[13px] text-text-faint">입력 형식, 출력 형식, 예시</p>
                <RequirementsView lines={requirements} className="mt-2" />
              </div>
            ) : (
              <button
                type="button"
                onClick={onShowMemo}
                className="inline-flex min-h-8 items-center gap-1 rounded-md text-[14px] font-bold text-brand hover:underline"
              >
                기술 메모 보기
                <ChevronRight size={14} aria-hidden />
              </button>
            )}
          </section>
        )}
      </div>
    </article>
  )
}

/** 티켓 전체를 편집기 위에 넓게 보여 주는 창. Esc나 바깥을 누르면 닫힌다. 스크롤은 창 안에서만 */
function TicketModal({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return createPortal(
    <div
      className="fade-in fixed inset-0 z-[70] flex items-center justify-center overflow-hidden bg-bg/70 p-6"
      role="dialog"
      aria-modal="true"
      aria-label="업무 티켓 넓게 보기"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="relative flex max-h-full w-full max-w-[860px] flex-col rounded-xl border border-line bg-panel shadow-modal">
        <div className="flex shrink-0 items-center justify-between border-b border-line px-4 py-1.5">
          <span className="label">업무 티켓</span>
          <IconButton label="닫기 (Esc)" onClick={onClose} className="-mr-2">
            <X size={18} aria-hidden />
          </IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-4">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

export function TicketCard({
  ticket,
  sessionId,
  requirements,
  files,
  onOpenLink,
  onShowMemo,
}: {
  ticket: Ticket
  sessionId: string
  requirements: readonly string[]
  files: readonly string[]
  onOpenLink: (path: string) => void
  onShowMemo: () => void
}) {
  const { checks, toggle } = useChecks(sessionId, ticket)
  const [wide, setWide] = useState(false)
  const shared = { ticket, requirements, files, checks, toggle, onShowMemo }

  return (
    <>
      <TicketView {...shared} onOpenLink={onOpenLink} onExpand={() => setWide(true)} />
      {wide && (
        <TicketModal onClose={() => setWide(false)}>
          <TicketView
            {...shared}
            wide
            onOpenLink={(p) => {
              setWide(false)
              onOpenLink(p)
            }}
          />
        </TicketModal>
      )}
    </>
  )
}
