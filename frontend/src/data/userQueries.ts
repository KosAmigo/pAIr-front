import { api, type Task, type TaskSummary } from '../api'
import { freshOnMount, queryKeys } from './queryKeys'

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

export const REPORT_POLL_MS = 2000
export const reportQuery = (attemptId: string, poll = true) => ({
  queryKey: queryKeys.report(attemptId),
  queryFn: () => api.report(attemptId),
  refetchInterval: (q: { state: { data?: { status: string } } }) => (poll && q.state.data?.status === 'SCORING' ? REPORT_POLL_MS : false),
  ...freshOnMount,
})

/**
 * 실전 응시자용 결과 요약. 회차가 켰을 때만 서버가 summary 를 준다(점수·순위는 오지 않는다).
 * 아직 채점 중이거나 꺼져 있거나 서버가 막으면(403, 404) 빈 목록으로 두어 제출 화면을 그대로 둔다.
 */
export const candidateSummaryQuery = (attemptId: string) => ({
  queryKey: queryKeys.candidateSummary(attemptId),
  queryFn: async () => {
    try {
      const r = await api.report(attemptId)
      return r.summary ?? []
    } catch {
      return []
    }
  },
  ...freshOnMount,
  retry: false,
})

export const attemptQuery = (attemptId: string) => ({
  queryKey: queryKeys.attempt(attemptId),
  queryFn: () => api.attempt(attemptId),
  ...freshOnMount,
})
