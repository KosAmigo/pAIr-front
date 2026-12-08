// 대시보드 오른쪽 위: 내 MMR 에 맞는 추천 과제 (GET /api/recommendations/tasks).
// 풀던 과제는 "이어서 풀기", 처음 풀 과제는 예상 점수가 약 60점인(조금 어려운) 것부터, 다 풀었으면 "다시 도전".
import { useState, type MouseEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Loader2, Play, RotateCcw, Sparkles } from 'lucide-react'
import { api, type TaskRecommendation, type TaskVariant } from '../../api'
import { useStartAttempt } from '../../exam/hooks/useStartAttempt'
import { recommendationsQuery } from '../../data/recommendations'
import { queryKeys } from '../../data/queryKeys'
import { StartBlockedModal } from '../StartBlockedModal'
import { LanguagePickerModal } from '../LanguagePickerModal'

const REASON: Record<TaskRecommendation['reason'], string> = { RESUME: '이어서 풀기', NEW: '처음 도전', RETRY: '다시 도전' }

function detail(r: TaskRecommendation) {
  const parts: string[] = []
  if (r.reason === 'RETRY' && r.bestScore != null) parts.push(`내 최고 ${r.bestScore}점`)
  else parts.push(`예상 ${Math.round(r.expectedScore)}점`)
  if (r.averageScore != null) parts.push(`평균 ${r.averageScore}점`)
  parts.push(r.people > 0 ? `${r.people.toLocaleString('ko-KR')}명이 풀었어요` : '아직 푼 사람이 없어요')
  return parts.join(' · ')
}

export function TaskRecommendations() {
  const q = useQuery(recommendationsQuery)
  // 추천은 기준 과제를 준다. 언어를 골라야 하는지는 과제 목록에서 확인한다
  const tasksQ = useQuery({ queryKey: queryKeys.taskLanguages, queryFn: () => api.taskList(), retry: false })
  const variantsOf = (taskId: string) => {
    const v = tasksQ.data?.find((t) => t.id === taskId)?.variants
    return v && v.length > 1 ? v : undefined
  }
  const { start, startNow, startingId, blocked, close } = useStartAttempt()
  const [picking, setPicking] = useState<{ title: string; variants: TaskVariant[] } | null>(null)
  const challenge = (r: TaskRecommendation) => (e: MouseEvent) => {
    const variants = variantsOf(r.taskId)
    if (!variants) return start(r.taskId)(e)
    e.preventDefault()
    setPicking({ title: r.title, variants })
  }
  const list = q.data ?? []

  if (q.isPending || tasksQ.isPending) {
    return (
      <p role="status" className="flex items-center gap-2 border-t border-line px-5 py-4 text-[14px] text-text-muted">
        <Loader2 size={14} className="animate-spin" aria-hidden /> 추천 과제를 고르는 중
      </p>
    )
  }
  // 추천을 못 받으면(옛 서버·오류) 대시보드를 방해하지 않게 조용히 안내만
  if (q.error || list.length === 0) {
    return <p className="border-t border-line px-5 py-4 text-[14px] text-text-muted">지금 추천할 과제가 없습니다.</p>
  }
  return (
    <section aria-label="추천 과제" className="border-t border-line px-5 py-4">
      <p className="label flex items-center gap-1.5">
        <Sparkles size={13} aria-hidden /> 내 MMR 추천
      </p>
      <ul className="mt-2 flex flex-col gap-2">
        {list.map((r) => {
          const resume = r.reason === 'RESUME' && r.attemptId
          return (
            <li key={`${r.reason}-${r.taskId}`} className="flex items-center gap-3 rounded-md border border-line bg-panel px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2">
                  <span className="shrink-0 rounded-full bg-brand-dim px-2 py-0.5 text-[11px] font-semibold text-brand">
                    {REASON[r.reason]}
                  </span>
                  <span className="truncate text-[14px] font-semibold text-text">{r.title}</span>
                </p>
                <p className="tnum mt-1 truncate text-[12px] text-text-muted">
                  {detail(r)} · {r.minutes}분
                </p>
              </div>
              {resume ? (
                <Link
                  to={`/exam/${encodeURIComponent(r.attemptId!)}`}
                  aria-label={`${r.title} 이어서 풀기`}
                  className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-brand hover:underline"
                >
                  <Play size={14} aria-hidden /> 이어서
                </Link>
              ) : (
                <Link
                  to={variantsOf(r.taskId) ? '/tasks' : `/exam/new?task=${encodeURIComponent(r.taskId)}`}
                  onClick={challenge(r)}
                  aria-busy={startingId === r.taskId}
                  aria-label={`${r.title} ${r.reason === 'RETRY' ? '다시 도전' : '도전'}`}
                  className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-brand hover:underline"
                >
                  {startingId === r.taskId ? (
                    <Loader2 size={14} className="animate-spin" aria-hidden />
                  ) : r.reason === 'RETRY' ? (
                    <RotateCcw size={14} aria-hidden />
                  ) : null}
                  {r.reason === 'RETRY' ? '다시' : '도전'}
                </Link>
              )}
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-[12px] text-text-muted">
        내 MMR로 약 60점쯤 받을 조금 어려운 과제를 먼저 권합니다. MMR은 과제를 처음 풀 때만 바뀝니다.
      </p>
      {picking && (
        <LanguagePickerModal
          title={picking.title}
          variants={picking.variants}
          onPick={(id) => {
            setPicking(null)
            startNow(id)
          }}
          onClose={() => setPicking(null)}
        />
      )}
      {blocked && <StartBlockedModal message={blocked.message} creditShortage={blocked.creditShortage} onClose={close} />}
    </section>
  )
}
