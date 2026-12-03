import { useQuery } from '@tanstack/react-query'
import { consoleApi } from '../consoleApi'
import { queryKeys } from './queryKeys'

export const taskExposureQuery = {
  queryKey: queryKeys.taskExposure,
  queryFn: async () => {
    const d = await consoleApi.taskExposure()
    // 모양이 다른 응답(옛 서버의 빈 응답 등)은 없는 기능으로 본다
    if (!d || !Array.isArray(d.items)) throw new Error('노출 현황 응답이 올바르지 않습니다.')
    return d
  },
  // 백엔드가 없으면 404: 다시 시도하지 않고 은퇴 탭을 숨긴다
  retry: false,
  staleTime: 0,
}

/** 관리자만 부른다. 실패(404 포함)하면 data 가 없고 isError 라서 화면이 은퇴 탭을 숨긴다 */
export function useTaskExposure(enabled: boolean) {
  return useQuery({ ...taskExposureQuery, enabled })
}
