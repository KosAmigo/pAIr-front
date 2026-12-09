import { useState } from 'react'
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pagination } from '../../components/Pagination'
import { Archive, CircleCheck, Eye, Inbox, Loader2, type LucideIcon } from 'lucide-react'
import { GradientText } from '../../components/fx'
import { Panel } from '../../components/ui'
import { taskIssuesApi, type TaskIssueCategory, type TaskIssueStatus } from '../../api'
import { LANGUAGE_LABEL } from '../../lib/taskLanguages'
import { baseTaskId, codeVariantLanguage } from '../../data/taskBoard'
import { queryKeys, errorMessage } from '../../data/queryKeys'
import { taskIssueCountQuery } from '../../data/taskIssues'
import { ConsoleSummary, SUMMARY_TONE, type SummaryTone } from './ConsoleSummary'

const categories: { value: TaskIssueCategory | 'ALL'; label: string }[] = [
  { value: 'ALL', label: '전체 카테고리' },
  { value: 'QUESTION_ERROR', label: '문제 오류' },
  { value: 'ANSWER_EXPLANATION', label: '정답·해설 오류' },
  { value: 'DESCRIPTION_GAP', label: '조건·설명 부족' },
  { value: 'DIFFICULTY', label: '난이도 의견' },
  { value: 'OTHER', label: '기타' },
]
const statuses: { value: TaskIssueStatus | 'ALL'; label: string }[] = [
  { value: 'ALL', label: '전체 상태' },
  { value: 'NEW', label: '접수' },
  { value: 'IN_REVIEW', label: '확인 중' },
  { value: 'RESOLVED', label: '반영 완료' },
  { value: 'CLOSED', label: '종료' },
]
/** 요약 카드의 칸: 상태마다 아이콘과 색 (누르면 그 상태로 목록을 거른다) */
const STATUS_TILES: { value: TaskIssueStatus; icon: LucideIcon; tone: SummaryTone; sub: string }[] = [
  { value: 'NEW', icon: Inbox, tone: SUMMARY_TONE.caution, sub: '확인을 기다려요' },
  { value: 'IN_REVIEW', icon: Eye, tone: SUMMARY_TONE.brand, sub: '살펴보는 중' },
  { value: 'RESOLVED', icon: CircleCheck, tone: SUMMARY_TONE.signal, sub: '문제에 반영했어요' },
  { value: 'CLOSED', icon: Archive, tone: SUMMARY_TONE.plain, sub: '처리를 마쳤어요' },
]
const categoryLabel = Object.fromEntries(categories.map((c) => [c.value, c.label])) as Record<string, string>
const statusLabel = Object.fromEntries(statuses.map((s) => [s.value, s.label])) as Record<string, string>
const date = (value: string) => new Date(value).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })

export default function ConsoleTaskIssues() {
  const [taskId, setTaskId] = useState('')
  const [category, setCategory] = useState<TaskIssueCategory | 'ALL'>('ALL')
  const [status, setStatus] = useState<TaskIssueStatus | 'ALL'>('ALL')
  const [page, setPage] = useState(0)
  const client = useQueryClient()
  const key = queryKeys.taskIssues(taskId, category, status, page)
  const q = useQuery({ queryKey: key, queryFn: () => taskIssuesApi.list({ taskId, category, status, page }), staleTime: 0 })
  const counts = useQueries({ queries: STATUS_TILES.map((t) => taskIssueCountQuery(t.value)) })
  const countsLoading = counts.some((r) => r.data == null)
  const newCount = counts[0].data ?? 0
  async function update(id: number, next: TaskIssueStatus) {
    await taskIssuesApi.changeStatus(id, next)
    await client.invalidateQueries({ queryKey: queryKeys.taskIssuesAll })
  }
  return (
    <div className="flex flex-col gap-6 px-8 pt-6 pb-12">
      <ConsoleSummary
        label="문제 건의 요약"
        eyebrow="TASK FEEDBACK"
        title={
          <>
            문제 <GradientText>건의</GradientText>를 확인해요
          </>
        }
        description={
          countsLoading
            ? '건의를 불러오는 중이에요.'
            : newCount > 0
              ? `새로 접수된 건의 ${newCount}개를 확인해 주세요.`
              : '새로 접수된 건의가 없어요.'
        }
        tilesLabel="상태별 건의 수"
        loading={countsLoading}
        tiles={STATUS_TILES.map((t, i) => ({
          key: t.value,
          label: statusLabel[t.value],
          icon: t.icon,
          tone: t.tone,
          value: counts[i].data ?? 0,
          unit: '개',
          sub: t.sub,
          pulse: t.value === 'NEW' && newCount > 0,
          pressed: status === t.value,
          onClick: () => {
            setStatus(status === t.value ? 'ALL' : t.value)
            setPage(0)
          },
        }))}
      />
      <div className="flex flex-wrap gap-2">
        <input
          aria-label="과제 코드"
          value={taskId}
          onChange={(e) => {
            setTaskId(e.target.value)
            setPage(0)
          }}
          placeholder="과제 코드"
          className="h-9 w-48 rounded-md border border-line-strong bg-panel px-3 text-sm text-text"
        />
        <select
          aria-label="카테고리"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value as typeof category)
            setPage(0)
          }}
          className="h-9 rounded-md border border-line-strong bg-panel px-3 text-sm text-text"
        >
          {categories.map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
        </select>
        <select
          aria-label="상태"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as typeof status)
            setPage(0)
          }}
          className="h-9 rounded-md border border-line-strong bg-panel px-3 text-sm text-text"
        >
          {statuses.map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
        </select>
      </div>
      <Panel
        label="TASK FEEDBACK"
        title="접수된 건의"
        flush
        actions={
          <>
            {q.data && (
              <span className="mr-2 font-mono text-[13px] text-text-muted">총 {q.data.totalElements.toLocaleString('ko-KR')}건</span>
            )}
            {q.isFetching && <Loader2 size={16} className="animate-spin text-brand" aria-label="불러오는 중" />}
          </>
        }
      >
        {q.error ? (
          <p role="alert" className="p-5 text-sm text-alert">
            {errorMessage(q.error) ?? '건의 목록을 불러오지 못했습니다.'}{' '}
            <button onClick={() => void q.refetch()} className="underline">
              다시 시도
            </button>
          </p>
        ) : !q.data ? (
          <p className="p-6 text-sm text-text-muted">불러오는 중…</p>
        ) : q.data.items.length === 0 ? (
          <p className="p-10 text-center text-sm text-text-muted">접수된 건의가 없습니다.</p>
        ) : (
          <div className="divide-y divide-line">
            {q.data.items.map((issue) => (
              <article key={issue.id} className="flex flex-col gap-3 p-4 md:flex-row md:items-start md:p-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
                    <span className="font-mono">{baseTaskId(issue.taskId)}</span>
                    <span>·</span>
                    <span>{issue.taskTitle}</span>
                    {(issue.language ?? codeVariantLanguage(issue.taskId)) && (
                      <span className="inline-flex h-5 items-center rounded-full bg-panel-raised px-2 text-[12px] font-semibold text-text">
                        {LANGUAGE_LABEL[(issue.language ?? codeVariantLanguage(issue.taskId))!]}판에서 건의
                      </span>
                    )}
                    <span>·</span>
                    <span>{categoryLabel[issue.category] ?? issue.category}</span>
                    {issue.questionNumber && (
                      <>
                        <span>·</span>
                        <span>{issue.questionNumber}</span>
                      </>
                    )}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-text">{issue.message}</p>
                  <p className="mt-2 text-xs text-text-muted">
                    {issue.submitterName} · {issue.submitterEmail} · {date(issue.createdAt)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xs text-text-muted">{statusLabel[issue.status]}</span>
                  <select
                    aria-label={`${issue.taskTitle} 건의 상태`}
                    value={issue.status}
                    onChange={(e) => void update(issue.id, e.target.value as TaskIssueStatus)}
                    className="h-9 rounded-md border border-line-strong bg-panel px-2 text-sm text-text"
                  >
                    {statuses.slice(1).map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </article>
            ))}
          </div>
        )}
        {q.data && (
          <Pagination
            page={page}
            totalPages={q.data.totalPages}
            onChange={setPage}
            label="건의 목록 페이지"
            className="border-t border-line p-3"
          />
        )}
      </Panel>
    </div>
  )
}
