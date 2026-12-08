import { useQuery } from '@tanstack/react-query'
import { attemptQuery } from '../../data/userQueries'
import { attemptFileQuery } from '../../data/reportTaskForm'
import { deliverableLabel, mailBodyOf, taskFormatOf } from '../../data/ticketModel'
import { MailHeadRows, TicketSummary } from '../TaskFormat'
import { MarkdownView } from '../MarkdownView'
import { isMarkdownPath } from '../markdownPath'
import { Panel } from '../ui'

/**
 * 리포트의 과제 형태 카드. 비개발이면 산출물 형태 이름과, 응시자가 낸 글을 그 형태의 틀(메일이면 받는 사람, 참조, 제목, 본문) 그대로,
 * 개발이면 업무 티켓 요약(키, 제목, 완료 조건) 접이식 카드. 서버가 칸을 안 주거나 불러오지 못하면 아무것도 그리지 않는다.
 */
export function TaskFormatCard({ attemptId }: { attemptId: string }) {
  const view = useQuery(attemptQuery(attemptId))
  const f = view.data ? taskFormatOf(view.data.task) : null
  const file = f?.deliverable?.file ?? ''
  const submitted = useQuery({ ...attemptFileQuery(attemptId, file), enabled: !!file })
  if (!f) return null
  const { deliverable, ticket } = f
  const label = deliverableLabel(deliverable)
  const content = submitted.data?.trim() ?? ''
  const mail = deliverable?.kind === 'MAIL_REPLY' && deliverable.mail ? deliverable : null
  const text = mail ? mailBodyOf(content) : content
  return (
    <div data-testid="report-task-format" className="col-span-12">
      <Panel reveal label="TASK FORMAT" title={label ? `산출물 형태: ${label}` : '업무 티켓'}>
        <div className="flex flex-col gap-3">
          {mail && (
            <div className="max-w-[640px]">
              <MailHeadRows deliverable={mail} />
            </div>
          )}
          {deliverable && text && isMarkdownPath(file) && <MarkdownView source={text} testId="report-deliverable-body" />}
          {deliverable && text && !isMarkdownPath(file) && (
            <pre
              data-testid="report-deliverable-body"
              className="max-h-[420px] overflow-auto rounded-lg border border-line bg-panel-sunken p-4 font-sans text-[15px] leading-7 break-keep whitespace-pre-wrap text-text"
            >
              {text}
            </pre>
          )}
          {deliverable && !text && !submitted.isPending && <p className="text-[15px] text-text-muted">낸 글이 비어 있어요.</p>}
          {ticket && <TicketSummary ticket={ticket} />}
        </div>
      </Panel>
    </div>
  )
}
