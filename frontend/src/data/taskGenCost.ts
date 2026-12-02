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
