import { ChevronDown, Mail, PenLine, Ticket } from 'lucide-react'
import { deliverableLabel, mailRows, taskFormatOf, ticketMeta, type Deliverable, type Ticket as TicketModel } from '../data/ticketModel'
import { cx } from './cx'

/** 산출물 형태 이름 배지(예: 회신 메일). 칸이 없으면 그리지 않는다 */
export function DeliverableBadge({ deliverable, className }: { deliverable: Deliverable | null; className?: string }) {
  const label = deliverableLabel(deliverable)
  if (!deliverable || !label) return null
  const Icon = deliverable.kind === 'MAIL_REPLY' ? Mail : PenLine
  return (
    <span
      data-testid="deliverable-badge"
      className={cx('inline-flex items-center gap-1.5 rounded-full bg-brand-dim px-2.5 py-1 text-[13px] font-bold text-brand', className)}
    >
      <Icon size={14} aria-hidden /> 산출물 형태: {label}
    </span>
  )
}

/** 티켓 키와 제목 한 줄 배지 */
export function TicketBadge({ ticket, className }: { ticket: TicketModel | null; className?: string }) {
  if (!ticket) return null
  return (
    <span
      data-testid="ticket-badge"
      className={cx(
        'inline-flex min-w-0 items-center gap-1.5 rounded-full bg-panel-raised px-2.5 py-1 text-[13px] font-bold text-text',
        className,
      )}
    >
      <Ticket size={14} className="shrink-0 text-brand" aria-hidden />
      {ticket.key && <span className="tnum shrink-0 font-mono">{ticket.key}</span>}
      {ticket.title && <span className="min-w-0 truncate">{ticket.title}</span>}
    </span>
  )
}

/** 메일 머리 세 줄(받는 사람, 참조, 제목). 회신 메일일 때만 */
export function MailHeadRows({ deliverable }: { deliverable: Deliverable }) {
  if (!deliverable.mail) return null
  return (
    <dl data-testid="mail-head" className="overflow-hidden rounded-lg border border-line bg-panel-sunken text-[14px]">
      {mailRows(deliverable.mail).map((r) => (
        <div key={r.name} className="flex items-baseline gap-3 border-b border-line px-3 py-2 last:border-b-0">
          <dt className="w-16 shrink-0 font-semibold text-text-muted">{r.label}</dt>
          <dd data-testid={`mail-${r.name}`} className={cx('min-w-0 break-keep text-text', r.name === 'subject' && 'font-bold')}>
            {r.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** 티켓 요약 접이식 카드: 닫혀 있을 때 키와 제목, 펼치면 담당·요청자와 완료 조건 */
export function TicketSummary({ ticket, defaultOpen = false }: { ticket: TicketModel; defaultOpen?: boolean }) {
  const meta = ticketMeta(ticket)
  return (
    <details data-testid="ticket-summary" open={defaultOpen} className="group rounded-xl border border-line bg-panel">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2.5 px-4 py-2 marker:content-none">
        <Ticket size={16} className="shrink-0 text-brand" aria-hidden />
        {ticket.key && <span className="tnum shrink-0 font-mono text-[14px] font-bold text-text">{ticket.key}</span>}
        <span className="min-w-0 flex-1 truncate text-[15px] font-bold text-text">{ticket.title || '업무 티켓'}</span>
        {ticket.priority && <span className="shrink-0 text-[13px] font-bold text-text-muted">{ticket.priority}</span>}
        <ChevronDown size={16} className="shrink-0 text-text-muted transition-transform duration-150 group-open:rotate-180" aria-hidden />
      </summary>
      <div className="flex flex-col gap-3 border-t border-line px-4 py-3">
        {meta.length > 0 && (
          <dl className="flex flex-wrap gap-x-5 gap-y-1 text-[14px]">
            {meta.map((m) => (
              <div key={m.label} className="flex gap-1.5">
                <dt className="font-semibold text-text-muted">{m.label}</dt>
                <dd className="font-bold text-text">{m.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {ticket.acceptance.length > 0 && (
          <div>
            <h3 className="text-[14px] font-bold text-text">완료 조건</h3>
            <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-5">
              {ticket.acceptance.map((a, i) => (
                <li key={i} className="text-[15px] leading-6 break-keep text-text">
                  {a}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </details>
  )
}

/** 과제 정의 한 칸 묶음(콘솔 개요, 만드는 중 결과용): 형태 배지, 메일 머리, 티켓 요약 */
export function TaskFormatBlock({ task }: { task: unknown }) {
  const f = taskFormatOf(task)
  if (!f) return null
  return (
    <div data-testid="task-format" className="flex flex-col items-start gap-3">
      <DeliverableBadge deliverable={f.deliverable} />
      {f.deliverable?.mail && (
        <div className="w-full max-w-[560px]">
          <MailHeadRows deliverable={f.deliverable} />
        </div>
      )}
      {f.ticket && (
        <div className="w-full">
          <TicketSummary ticket={f.ticket} />
        </div>
      )}
    </div>
  )
}
