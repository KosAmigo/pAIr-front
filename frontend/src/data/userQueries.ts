import { api, type Task, type TaskSummary } from '../api'
import { freshOnMount, queryKeys } from './queryKeys'

export type TaskRow = Task & Pick<TaskSummary, 'status' | 'people' | 'averageScore' | 'averageStars' | 'starCount' | 'variants' | 'origin'>

export const tasksQuery = {
  queryKey: queryKeys.tasks,
  queryFn: async (): Promise<TaskRow[]> => {
    const list = await api.taskList()
    const defs = await Promise.all(list.map((s) => api.task(s.id)))
    return defs.map((d, i): TaskRow => ({ ...d, status: list[i].status, people: list[i].people, averageScore: list[i].averageScore, averageStars: list[i].averageStars, starCount: list[i].starCount, variants: list[i].variants, origin: list[i].origin ?? d.origin ?? null }))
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

export const attemptQuery = (attemptId: string) => ({
  queryKey: queryKeys.attempt(attemptId),
  queryFn: () => api.attempt(attemptId),
  ...freshOnMount,
})
