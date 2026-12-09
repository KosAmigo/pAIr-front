// 관리자 서버 현황 (ADMIN): 서버가 10초마다 읽어 둔 지표를 같은 간격으로 다시 불러온다 (GET /api/admin/monitoring?range=)
import { keepPreviousData } from '@tanstack/react-query'
import { call } from '../api'
import type { Monitoring, MonitoringRange } from '../pages/console/monitoringView'
import { queryKeys } from './queryKeys'

export const MONITORING_REFRESH_MS = 10_000

export const monitoringQuery = (range: MonitoringRange) => ({
  queryKey: queryKeys.adminMonitoring(range),
  queryFn: () => call<Monitoring>('GET', `/api/admin/monitoring?range=${range}`),
  refetchInterval: MONITORING_REFRESH_MS,
  staleTime: 0,
  // 구간을 바꿔도 새 값이 올 때까지 이전 그래프를 둬서 화면이 깜빡이지 않는다
  placeholderData: keepPreviousData,
})
