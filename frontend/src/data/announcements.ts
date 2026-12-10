// 장애·점검 공지: 배너는 1분마다 다시 읽고, 관리자 목록은 올리거나 내린 뒤에 다시 읽는다
import { announcementsApi } from '../api'
import { queryKeys } from './queryKeys'

const ACTIVE_REFETCH_MS = 60_000

export const activeAnnouncementsQuery = {
  queryKey: queryKeys.announcements,
  queryFn: announcementsApi.active,
  refetchInterval: ACTIVE_REFETCH_MS,
  staleTime: ACTIVE_REFETCH_MS / 2,
}

export const adminAnnouncementsQuery = {
  queryKey: queryKeys.adminAnnouncements,
  queryFn: announcementsApi.recent,
  staleTime: 0,
}

/** 끝나는 시각을 고르는 선택지. null 은 관리자가 내릴 때까지 */
export const DURATION_OPTIONS: { value: string; label: string; hours: number | null }[] = [
  { value: '1', label: '1시간', hours: 1 },
  { value: '6', label: '6시간', hours: 6 },
  { value: '24', label: '24시간', hours: 24 },
  { value: 'none', label: '내릴 때까지', hours: null },
]
