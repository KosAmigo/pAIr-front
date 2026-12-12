import { api, type ApiError, type Task, type TaskSummary } from '../api'
import { summaryFromError, summaryPollInterval, type SummaryResult } from './candidateSummary'
import { freshOnMount, queryKeys } from './queryKeys'
import { REPORT_POLL_MS, reportPollInterval, type ReportPollState } from './reportPoll'

export type TaskRow = Task &
  Pick<
    TaskSummary,
    'status' | 'people' | 'averageScore' | 'averageStars' | 'starCount' | 'variants' | 'origin' | 'competencies' | 'tier' | 'ratedCount'
  >

export const tasksQuery = {
  queryKey: queryKeys.tasks,
  queryFn: async (): Promise<TaskRow[]> => {
    const list = await api.taskList()
    const defs = await Promise.all(list.map((s) => api.task(s.id)))
    return defs.map((d, i): TaskRow => ({
      ...d,
      status: list[i].status,
      people: list[i].people,
      averageScore: list[i].averageScore,
      averageStars: list[i].averageStars,
      starCount: list[i].starCount,
      variants: list[i].variants,
      competencies: list[i].competencies,
      tier: list[i].tier ?? null,
      ratedCount: list[i].ratedCount,
      origin: list[i].origin ?? d.origin ?? null,
    }))
  },
  ...freshOnMount,
}

export const attemptsQuery = (includeEmpty = false) => ({
  queryKey: queryKeys.attempts(includeEmpty),
  queryFn: () => api.list(includeEmpty),
  ...freshOnMount,
})

export { REPORT_POLL_MS }
export const reportQuery = (attemptId: string, poll = true) => ({
  queryKey: queryKeys.report(attemptId),
  queryFn: () => api.report(attemptId),
  refetchInterval: (q: ReportPollState) => reportPollInterval(q, poll),
  ...freshOnMount,
})

/**
 * 실전 응시자용 결과 요약(점수·순위는 오지 않는다). 응시자에게 열린 GET /summary 를 읽는다.
 * 채점 전(409)이면 pending 으로 두고 잠깐 뒤 다시 읽는다. 회차가 꺼 둔 경우(403)와 그 밖의 오류는 hidden 으로 칸을 숨긴다.
 */
export const candidateSummaryQuery = (attemptId: string) => ({
  queryKey: queryKeys.candidateSummary(attemptId),
  queryFn: async (): Promise<SummaryResult> => {
    try {
      const r = await api.candidateSummary(attemptId)
      return { state: 'ready', rows: r.summary ?? [] }
    } catch (e) {
      return summaryFromError((e as ApiError).status)
    }
  },
  refetchInterval: summaryPollInterval,
  ...freshOnMount,
  retry: false,
})

export const attemptQuery = (attemptId: string) => ({
  queryKey: queryKeys.attempt(attemptId),
  queryFn: () => api.attempt(attemptId),
  ...freshOnMount,
})
