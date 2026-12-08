import { Mail, PenLine } from 'lucide-react'
import { deliverableHead, mailRows, type Deliverable } from '../../data/ticketModel'

/** 비개발 산출물 편집기 위 머리: 형태 이름과 한 줄 안내, 회신 메일이면 메일 작성 창의 받는 사람, 참조, 제목 */
export function DeliverableHead({ deliverable }: { deliverable: Deliverable }) {
  const head = deliverableHead(deliverable)
  if (!head) return null
  const Icon = deliverable.kind === 'MAIL_REPLY' ? Mail : PenLine
  return (
    <div data-testid="deliverable-head" className="fade-in shrink-0 border-b border-line bg-panel">
      <div className="flex items-center gap-2.5 px-12 py-3">
        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-dim text-brand">
          <Icon size={16} aria-hidden />
        </span>
        <p className="min-w-0 text-[15px] break-keep text-text-muted">
          <b data-testid="deliverable-kind" className="font-bold text-text">
            {head.label}
          </b>
          <span className="mx-1.5 text-text-faint" aria-hidden>
            /
          </span>
          {head.hint}
        </p>
      </div>
      {deliverable.mail && (
        <dl data-testid="mail-head" className="mx-12 mb-3 overflow-hidden rounded-lg border border-line bg-panel-sunken text-[14px]">
          {mailRows(deliverable.mail).map((r) => (
            <div key={r.name} className="flex items-baseline gap-3 border-b border-line px-3 py-2 last:border-b-0">
              <dt className="w-16 shrink-0 font-semibold text-text-faint">{r.label}</dt>
              <dd
                data-testid={`mail-${r.name}`}
                className={r.name === 'subject' ? 'min-w-0 font-bold break-keep text-text' : 'min-w-0 break-keep text-text'}
              >
                {r.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}
