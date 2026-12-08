import { useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryClient } from '../../../queryClient'
import { queryKeys, errorMessage } from '../../../data/queryKeys'
import { taskGenApi, type JobRow } from '../../../data/taskGen'
import { activeCount, jobsPollMs, newlyDone } from '../../../data/taskGenJobs'

export { JOBS_BUSY_MS as JOBS_POLL_MS } from '../../../data/taskGenJobs'

type Jobs = { rows: JobRow[]; doneSeq: number }

async function fetchJobs(): Promise<Jobs> {
  const next = await taskGenApi.jobs()
  const rows = Array.isArray(next) ? next : []
  const prev = queryClient.getQueryData<Jobs>(queryKeys.genJobs)
  const done = newlyDone(prev?.rows ?? null, rows)
  return { rows, doneSeq: (prev?.doneSeq ?? 0) + (done.length ? 1 : 0) }
}

export function refreshGenJobs() {
  return queryClient.invalidateQueries({ queryKey: queryKeys.genJobs }, { cancelRefetch: false })
}

const setRefreshing = (v: boolean) => queryClient.setQueryData(queryKeys.genJobsRefreshing, v)

export async function refreshGenJobsNow() {
  setRefreshing(true)
  try {
    await Promise.all([refreshGenJobs(), new Promise((r) => window.setTimeout(r, 500))])
  } finally {
    setRefreshing(false)
  }
}

export function useGenJobs() {
  const q = useQuery({
    queryKey: queryKeys.genJobs,
    queryFn: fetchJobs,
    staleTime: 0,
    refetchInterval: (query) => jobsPollMs(query.state.data?.rows ?? null),
    refetchIntervalInBackground: false,
  })
  const flag = useQuery({
    queryKey: queryKeys.genJobsRefreshing,
    queryFn: () => false,
    enabled: false,
    initialData: false,
    staleTime: Infinity,
  })
  const rows = q.data?.rows ?? null
  const refresh = useCallback(() => void refreshGenJobs(), [])
  return {
    rows,
    error: errorMessage(q.error),
    doneSeq: q.data?.doneSeq ?? 0,
    fetchedAt: q.dataUpdatedAt || null,
    refreshing: flag.data,
    active: activeCount(rows),
    refresh,
    refreshNow: refreshGenJobsNow,
  }
}
