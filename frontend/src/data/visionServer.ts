// 추론 서버(RunPod GPU) 켜기·끄기 콘솔 데이터 (ADMIN). 상태는 켜는 중·끄는 중이면 빨리, 아니면 느리게 다시 불러온다.
import { call } from '../api'
import { pollIntervalMs, type VisionServerStatus } from '../pages/console/visionServerView'
import { freshOnMount, queryKeys } from './queryKeys'

const BASE = '/api/admin/vision-server'

export const visionServerApi = {
  status: () => call<VisionServerStatus>('GET', BASE),
  start: () => call<VisionServerStatus>('POST', `${BASE}/start`),
  /** force=false 에서 응시자가 있으면 409 ACTIVE_PARTICIPANTS (ApiError.body 에 activeParticipants) */
  stop: (force: boolean) => call<VisionServerStatus>('POST', `${BASE}/stop?force=${force}`),
}

export const visionServerQuery = () => ({
  queryKey: queryKeys.visionServer,
  queryFn: visionServerApi.status,
  ...freshOnMount,
  refetchInterval: (q: { state: { data?: VisionServerStatus } }) => pollIntervalMs(q.state.data?.state),
})
