// 과제 만들기 예상 비용 쿼리 (GET /api/admin/task-gen/cost-estimate). 조건이 바뀌는 동안 이전 값을 그대로 보여 줘 줄이 깜빡이지 않는다
import { keepPreviousData } from '@tanstack/react-query'
import { taskGenApi, type CostEstimateQuery } from './taskGen'
import { queryKeys } from './queryKeys'

export const costEstimateQuery = (q: CostEstimateQuery) => ({
  queryKey: queryKeys.taskGenCost(q.track, q.minutes, q.mode, q.count),
  queryFn: () => taskGenApi.costEstimate(q),
  staleTime: 60_000,
  retry: false,
  placeholderData: keepPreviousData,
})
