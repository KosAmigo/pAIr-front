import { proctorApi, ProctorApiError, serverOffsetFrom, type EntryInfo } from '../proctor/api/proctorApi.ts'
import { serverVisionWaiting } from '../proctor/features.ts'
import { freshOnMount, queryKeys } from './queryKeys'

/** 실전 회차의 과제별 제출 상태(과제 탭의 ✓). 초대 토큰으로 입장 정보를 다시 읽는다 */
export const liveEntryQuery = (invite: string) => ({
  queryKey: queryKeys.liveEntry(invite),
  queryFn: () => proctorApi.entry(invite),
  ...freshOnMount,
})

/** 서버 추론 준비를 기다리는 동안 입장 정보를 다시 읽는 간격 */
export const VISION_WAIT_POLL_MS = 10_000
/** 처음 불러오기가 일시 오류(네트워크·5xx)로 실패했을 때 다시 시도하는 횟수와 간격 */
const FIRST_LOAD_RETRIES = 5
const FIRST_LOAD_RETRY_MS = 2_000

export type LiveEntryData = { info: EntryInfo; offsetMs: number }

/** 입장 화면용: 입장 정보와 서버 시각 보정값. 링크가 틀린 경우(4xx)는 다시 시도하지 않는다 */
export const liveEntryGateQuery = (invite: string) => ({
  queryKey: queryKeys.liveEntryGate(invite),
  queryFn: async (): Promise<LiveEntryData> => {
    const requestedAt = Date.now()
    const info = await proctorApi.entry(invite)
    return { info, offsetMs: serverOffsetFrom(info.serverNow, requestedAt) }
  },
  retry: (failureCount: number, error: Error) =>
    (error instanceof ProctorApiError ? error.retryable : true) && failureCount < FIRST_LOAD_RETRIES,
  retryDelay: FIRST_LOAD_RETRY_MS,
  // 서버 추론을 요구하는데 준비되지 않았으면 준비될 때까지 계속 다시 읽는다. 준비되면 멈춘다
  refetchInterval: (query: { state: { data?: LiveEntryData } }) =>
    serverVisionWaiting(query.state.data?.info) ? VISION_WAIT_POLL_MS : false,
  ...freshOnMount,
})
