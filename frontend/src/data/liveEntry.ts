import { proctorApi } from '../proctor/api/proctorApi.ts'
import { freshOnMount, queryKeys } from './queryKeys'

/** 실전 회차의 과제별 제출 상태(과제 탭의 ✓). 초대 토큰으로 입장 정보를 다시 읽는다 */
export const liveEntryQuery = (invite: string) => ({
  queryKey: queryKeys.liveEntry(invite),
  queryFn: () => proctorApi.entry(invite),
  ...freshOnMount,
})
