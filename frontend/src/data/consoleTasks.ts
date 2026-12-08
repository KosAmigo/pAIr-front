import { useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryClient } from '../queryClient'
import { consoleApi, type ConsoleTaskDetail, type ConsoleTaskSummary, type TaskUsage } from '../consoleApi'
import { KINDS } from './catalog'
import { groupVariants } from './taskBoard'
import { errorMessage, queryKeys } from './queryKeys'

export { tabOf, type TaskTab } from './taskBoard'

export const kindName = (key: string) => KINDS.find((k) => k.key === key)?.name ?? key
export const trackName = (type: string) => (type === 'biz' ? '비개발' : '개발')

export const consoleTasksQuery = {
  queryKey: ['console-tasks'] as const,
  queryFn: async () => groupVariants(await consoleApi.tasks()),
}

export function loadTasks() {
  return queryClient.invalidateQueries({ queryKey: consoleTasksQuery.queryKey })
}

export function useTaskList(enabled = true) {
  const q = useQuery({ ...consoleTasksQuery, enabled })
  return {
    list: q.data ?? null,
    error: q.error ? (q.error instanceof Error ? q.error.message : String(q.error)) : null,
    loading: q.isFetching,
  }
}

const patchList = (next: ConsoleTaskSummary) =>
  queryClient.setQueryData<ConsoleTaskSummary[]>(consoleTasksQuery.queryKey, (l) => l?.map((t) => (t.id === next.id ? next : t)))

export async function setPublished(id: string, open: boolean) {
  const next = open ? await consoleApi.publishTask(id) : await consoleApi.hideTask(id)
  patchList(next)
  return next
}

export async function deleteTask(id: string) {
  await consoleApi.deleteTask(id)
  queryClient.setQueryData<ConsoleTaskSummary[]>(consoleTasksQuery.queryKey, (l) => l?.filter((t) => t.id !== id))
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: consoleTasksQuery.queryKey }),
    queryClient.invalidateQueries({ queryKey: queryKeys.genJobs }),
  ])
}

export async function setUsage(id: string, usage: TaskUsage) {
  const next = await consoleApi.changeUsage(id, usage)
  patchList(next)
  return next
}

export function useTaskVariants(id: string | undefined) {
  const q = useQuery({
    queryKey: queryKeys.consoleTaskVariants(id ?? ''),
    queryFn: () => consoleApi.taskVariants(id!),
    enabled: !!id,
    staleTime: 0,
    retry: false,
  })
  return q.data
}

export function useTaskDetail(id: string | undefined) {
  const q = useQuery({
    queryKey: queryKeys.consoleTask(id ?? ''),
    queryFn: () => consoleApi.task(id!),
    enabled: !!id,
    staleTime: 0,
    gcTime: 0,
  })
  const { refetch } = q
  const reload = useCallback(() => void refetch(), [refetch])
  const setSummary = useCallback(
    (summary: ConsoleTaskSummary) =>
      queryClient.setQueryData<ConsoleTaskDetail>(queryKeys.consoleTask(id ?? ''), (d) => (d ? { ...d, summary } : d)),
    [id],
  )
  return { detail: id ? (q.data ?? null) : null, error: id ? errorMessage(q.error) : null, reload, setSummary }
}
