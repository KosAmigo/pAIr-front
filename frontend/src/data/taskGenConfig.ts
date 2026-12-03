import { useQuery } from '@tanstack/react-query'
import { taskGenApi } from './taskGen'
import { queryKeys } from './queryKeys'

/** 이 서버가 과제를 생성하는지. 확인 전이거나 조회가 실패하면 true(켜진 것으로 보고, 막힌 서버면 409 문구가 대신 나온다) */
export function useTaskGenEnabled(): boolean {
  const q = useQuery({ queryKey: queryKeys.taskGenConfig, queryFn: taskGenApi.config, staleTime: 5 * 60_000, retry: false })
  return q.data?.enabled !== false
}
