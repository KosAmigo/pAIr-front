// 관리자 서버 현황 (ADMIN): 서버가 10초마다 읽어 둔 지표를 같은 간격으로 다시 불러온다 (GET /api/admin/monitoring)
import { call } from '../api'
import type { Monitoring } from '../pages/console/monitoringView'
import { queryKeys } from './queryKeys'

export const MONITORING_REFRESH_MS = 10_000

export const monitoringQuery = () => ({
  queryKey: queryKeys.adminMonitoring,
  queryFn: () => call<Monitoring>('GET', '/api/admin/monitoring'),
  refetchInterval: MONITORING_REFRESH_MS,
  staleTime: 0,
})
