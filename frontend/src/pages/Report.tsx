import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { Loader2, Play, RotateCcw } from 'lucide-react'
import { PageHeader, SelfShell } from '../components/SelfShell'
import { Button, ButtonLink } from '../components/ui'
import { MmrChangeCard } from '../components/report/MmrChangeCard'
import { ReportAskDrawer } from '../components/report/ReportAskDrawer'
import { TaskStarCard } from '../components/report/TaskStarCard'
import { isUnsubmitted } from '../lib/attempts'
import { ratingChange } from '../data/reportModels'
import { reportQuery } from '../data/userQueries'
import { REPORT_SLOW_AFTER } from '../data/reportPoll'
import { errorMessage, queryKeys } from '../data/queryKeys'
import { api, ApiError, type ReportResponse } from '../api'
import { ReportView } from './RealReport'

// 자가진단 결과 리포트: 응시자 본인을 위한 코칭. 실전 리포트(기업 담당자용 평가)는 콘솔 응시 상세에서 본다.
// 서버 응답에 coaching 이 없거나 칸이 비어 있으면 그 블록만 빠지고 기존 감점 내역 리포트가 나온다.
export default function Report() {
  const { attemptId = '' } = useParams()
  const queryClient = useQueryClient()
  const q = useQuery(reportQuery(attemptId))
  const data: ReportResponse | null = q.data ?? null
  const [actionError, setActionError] = useState<string | null>(null)
  const error = actionError ?? errorMessage(q.error)
  // 서버가 티어 변화를 주면 그 카드를 쓰고, 없을 때만 기존 MMR 변화 카드를 쓴다
  const hasRating = !!ratingChange(data?.coaching)

  // 채점이 오래 걸리면(약 10분) '지연 중'으로 알린다
  const slow =
    data?.status === 'SCORING' && (queryClient.getQueryState(queryKeys.report(attemptId))?.dataUpdateCount ?? 0) > REPORT_SLOW_AFTER

  const rescore = async () => {
    setActionError(null)
    try {
      // 누르기 직전에 상태를 한 번 더 확인한다. 그사이 DONE 이나 SCORING 으로 바뀌었으면 다시 채점하지 않는다
      const fresh = await queryClient.fetchQuery({ ...reportQuery(attemptId, false), staleTime: 0 })
      if (fresh.status === 'SCORING' || (fresh.status === 'DONE' && fresh.report && (fresh.report.version ?? 1) >= 2)) return
      await api.rescore(attemptId)
      queryClient.setQueryData<ReportResponse>(queryKeys.report(attemptId), (d) => (d ? { ...d, status: 'SCORING', error: null } : d))
    } catch (e) {
      setActionError((e as ApiError).message)
    } finally {
      // 성공이든 실패든 서버 상태를 다시 읽는다(다시 채점이 400 으로 막혔을 때 이미 DONE 일 수 있다)
      void queryClient.invalidateQueries({ queryKey: queryKeys.report(attemptId) })
    }
  }

  return (
    <SelfShell
      header={
        <PageHeader label="SELF-CHECK REPORT" title="결과 리포트">
          {data?.report && (
            <ButtonLink to={`/ranking?tab=task&task=${encodeURIComponent(data.report.taskId)}`} variant="ghost">
              과제 랭킹
            </ButtonLink>
          )}
          <ButtonLink
            to={data?.report ? `/review?task=${encodeURIComponent(data.report.taskId)}&b=${encodeURIComponent(attemptId)}` : '/review'}
            variant="secondary"
          >
            복기에서 보기
          </ButtonLink>
        </PageHeader>
      }
    >
      {error && <p className="m-8 rounded-md border border-alert/40 bg-alert/10 p-4 text-[15px] text-alert">{error}</p>}
      {!data && !error && (
        <p className="m-8 flex items-center gap-2 text-body text-text-muted">
          <Loader2 size={18} className="animate-spin" aria-hidden /> 불러오는 중
        </p>
      )}
      {data && data.status === 'DONE' && data.report && (data.report.version ?? 1) >= 2 && (
        <ReportView
          r={data.report}
          taskCode={data.taskCode}
          coaching={data.coaching}
          selfView
          questions={data.questions}
          extra={
            <>
              {!hasRating && <MmrChangeCard attemptId={attemptId} />}
              <TaskStarCard attemptId={attemptId} />
            </>
          }
        />
      )}
      {data && data.status === 'DONE' && data.report && (data.report.version ?? 1) >= 2 && data.reportAsk?.enabled && (
        <ReportAskDrawer attemptId={attemptId} creditCost={data.reportAsk.creditCost} />
      )}
      {data && data.status === 'DONE' && data.report && (data.report.version ?? 1) < 2 && (
        <div className="mx-auto mt-16 max-w-[640px] rounded-md border border-line bg-panel p-8">
          <span className="label">LEGACY REPORT</span>
          <h2 className="mt-2 text-h2 font-semibold">이전 채점 방식으로 만든 리포트입니다</h2>
          <p className="mt-3 text-[15px] leading-6 text-text-muted">
            채점 기준이 감점식(5개 항목, 총점 100점)으로 바뀌었습니다. 같은 응시 기록으로 다시 채점하면 새 리포트를 볼 수 있습니다.
          </p>
          <Button variant="primary" className="mt-6" onClick={() => void rescore()}>
            <RotateCcw size={18} aria-hidden /> 새 기준으로 다시 채점
          </Button>
        </div>
      )}
      {data && isUnsubmitted(data.status) && (
        <div className="mx-auto mt-16 max-w-[640px] rounded-md border border-line bg-panel p-8">
          <span className="label">IN PROGRESS</span>
          <h2 className="mt-2 text-h2 font-semibold">
            {data.status === 'FOLLOWUP' ? '후속 질문이 남아 있습니다' : '아직 제출하지 않은 풀이입니다'}
          </h2>
          <p className="mt-3 text-[15px] leading-6 text-text-muted">
            {data.status === 'FOLLOWUP' ? '후속 질문에 답하면 채점을 시작합니다.' : '제출하고 후속 질문에 답하면 채점을 시작합니다.'}
          </p>
          <ButtonLink to={`/exam/${encodeURIComponent(attemptId)}`} variant="primary" className="mt-6">
            <Play size={18} aria-hidden /> 이어서 풀기
          </ButtonLink>
        </div>
      )}
      {data && data.status === 'SCORING' && (
        <div className="mx-auto mt-16 max-w-[640px] rounded-md border border-line bg-panel p-8">
          <span className="label">SCORING</span>
          <h2 className="mt-2 flex items-center gap-2 text-h2 font-semibold">
            <Loader2 size={20} className="animate-spin text-brand" aria-hidden /> 채점하고 있습니다
          </h2>
          <ul className="mt-4 space-y-1 text-[15px] leading-6 text-text-muted">
            <li>숨은 테스트 케이스 실행 (개발 과제)</li>
            <li>대화 기록, 결과물, 후속 답변을 보고 보여 준 것을 하나씩 확인</li>
          </ul>
          {slow ? (
            <p role="status" className="mt-4 text-[14px] text-caution">
              채점이 평소보다 오래 걸리고 있습니다(지연 중). 이 화면은 계속 새로 고치니 잠시 뒤에 다시 확인해 주세요.
            </p>
          ) : (
            <p className="mt-4 text-[14px] text-text-faint">보통 1~3분 걸립니다. 이 화면은 2초마다 자동으로 새로 고칩니다.</p>
          )}
        </div>
      )}
      {data && data.status === 'ERROR' && (
        <div className="mx-auto mt-16 max-w-[640px] rounded-md border border-alert/40 bg-panel p-8">
          <span className="label text-alert">SCORING FAILED</span>
          <h2 className="mt-2 text-h2 font-semibold">채점하지 못했습니다</h2>
          <p className="mt-3 text-[15px] leading-6 text-text">{data.error}</p>
          <Button variant="secondary" className="mt-6" onClick={() => void rescore()}>
            <RotateCcw size={18} aria-hidden /> 다시 채점
          </Button>
        </div>
      )}
    </SelfShell>
  )
}
