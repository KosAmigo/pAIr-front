// 추론 서버(RunPod GPU) 켜기·끄기 콘솔 데이터 (ADMIN). 상태는 켜는 중·끄는 중이면 빨리, 아니면 느리게 다시 불러온다.
import { call } from '../api'
import {
  pollIntervalMs,
  requestPollIntervalMs,
  type VisionRequestState,
  type VisionServerRequest,
  type VisionServerStatus,
} from '../pages/console/visionServerView'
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

export const visionServerRequestsApi = {
  /** 관리자: 켜 달라는 요청 목록 */
  list: () => call<VisionServerRequest[]>('GET', `${BASE}/requests`),
  /** 관리자: 회차 생성자에게 서버 준비 메일을 보낸다 (이미 보냈어도 다시). 준비됨이 아니면 409 VISION_SERVER_NOT_READY */
  notify: (sessionId: number) => call<{ sessionId: number; notifiedAt: string }>('POST', `${BASE}/requests/${sessionId}/notify`),
  /** 매니저·감독관: 이 회차의 서버 준비 대기 상태 (읽기 전용) */
  stateOf: (sessionId: number) => call<{ state: VisionRequestState }>('GET', `/api/console/sessions/${sessionId}/vision-server-request`),
}

export const visionServerRequestsQuery = () => ({
  queryKey: queryKeys.visionServerRequests,
  queryFn: visionServerRequestsApi.list,
  ...freshOnMount,
  refetchInterval: 15000,
})

export const visionRequestStateQuery = (sessionId: number) => ({
  queryKey: queryKeys.visionRequestState(sessionId),
  queryFn: () => visionServerRequestsApi.stateOf(sessionId),
  ...freshOnMount,
  refetchInterval: (q: { state: { data?: { state: VisionRequestState } } }) => requestPollIntervalMs(q.state.data?.state),
})
