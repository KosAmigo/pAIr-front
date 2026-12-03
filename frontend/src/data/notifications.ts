// 콘솔 상단바 알림 종: 본인 알림 목록(30초마다 새로 확인)과 읽음 처리.
import { call } from '../api'
import type { NotificationList } from './notificationView'
import { freshOnMount, queryKeys } from './queryKeys'

const BASE = '/api/notifications'

/** 새 알림을 확인하는 간격 */
export const NOTIFICATION_POLL_MS = 30_000

export const notificationsApi = {
  list: () => call<NotificationList>('GET', BASE),
  read: (id: number) => call<void>('POST', `${BASE}/${id}/read`),
  readAll: () => call<void>('POST', `${BASE}/read-all`),
}

export const notificationsQuery = () => ({
  queryKey: queryKeys.notifications,
  queryFn: notificationsApi.list,
  ...freshOnMount,
  refetchInterval: NOTIFICATION_POLL_MS,
})
