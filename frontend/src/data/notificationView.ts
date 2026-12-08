// 콘솔 알림 종의 표시 규칙(순수 함수): 배지 글자, 접근성 이름, 상대 시각, 이동 가능한 링크.

export type AppNotification = {
  id: number
  type: string
  title: string
  body: string
  link: string | null
  createdAt: string
  readAt: string | null
}
export type NotificationList = { items: AppNotification[]; unreadCount: number }

/** 배지에 보이는 숫자. 폭이 흔들리지 않게 9 를 넘으면 9+ */
export const badgeText = (unread: number): string => (unread > 9 ? '9+' : String(unread))

/** 종 버튼의 접근성 이름 */
export const bellLabel = (unread: number): string => `알림, 안 읽은 ${Math.max(0, unread)}개`

/** 방금 전, n분 전, n시간 전, n일 전, 일주일이 넘으면 날짜 */
export function relativeTime(iso: string, now: number): string {
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return ''
  const s = Math.max(0, Math.floor((now - t) / 1000))
  if (s < 60) return '방금 전'
  if (s < 3600) return `${Math.floor(s / 60)}분 전`
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}일 전`
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** 앱 안 경로만 이동한다 (바깥 주소나 //host 는 무시) */
export const internalLink = (link: string | null | undefined): string | null =>
  link && link.startsWith('/') && !link.startsWith('//') ? link : null

/** 서버가 목록 모양이 아닌 값을 주어도 화면이 터지지 않게 */
export const normalizeList = (data: Partial<NotificationList> | undefined): NotificationList => ({
  items: Array.isArray(data?.items) ? data.items : [],
  unreadCount: typeof data?.unreadCount === 'number' ? data.unreadCount : 0,
})
