// 추론 서버 콘솔 화면의 순수 표시 규칙 (React 없이 node --test 로 시험한다).
// 계약: GET /api/admin/vision-server (pAIr-back). 상태·요금·응시자 수 세 가지만 보여 준다.

export type VisionServerState = 'OFF' | 'STARTING' | 'READY' | 'STOPPING' | 'ERROR'

export type VisionServerStatus = {
  state: VisionServerState
  errorReason: string | null
  startedAt: string | null
  uptimeSeconds: number
  costPerHourUsd: number | null
  costUsd: number | null
  gpuName: string | null
  activeParticipants: number
  idleSince: string | null
  autoStopAt: string | null
}

/** 켜는 중·끄는 중에는 빨리, 그 밖에는 느리게 다시 불러온다 */
export const FAST_POLL_MS = 3000
export const SLOW_POLL_MS = 30000

export const STATE_LABEL: Record<VisionServerState, string> = {
  OFF: '꺼짐',
  STARTING: '켜는 중',
  READY: '준비됨',
  STOPPING: '끄는 중',
  ERROR: '오류',
}

export function pollIntervalMs(state: VisionServerState | undefined): number {
  return state === 'STARTING' || state === 'STOPPING' ? FAST_POLL_MS : SLOW_POLL_MS
}

/** 켜기: 꺼짐·오류일 때만. 끄기: 켜는 중·준비됨·오류일 때(오류 때 남은 Pod 를 지울 수 있게) */
export const canStart = (s: VisionServerState): boolean => s === 'OFF' || s === 'ERROR'
export const canStop = (s: VisionServerState): boolean => s === 'STARTING' || s === 'READY' || s === 'ERROR'

/** 1시간 5분 / 3분 20초 / 40초 */
export function formatUptime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const sec = total % 60
  if (h > 0) return `${h}시간 ${m}분`
  if (m > 0) return `${m}분 ${sec}초`
  return `${sec}초`
}

export function formatUsd(n: number | null, digits = 2): string {
  return n == null ? '—' : `$${n.toFixed(digits)}`
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 자동 끄기 예정 시각을 브라우저 현지(한국) 시각 HH:mm 으로 */
export function formatClock(iso: string): string {
  const d = new Date(iso)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** 준비됨이고 응시자가 없고 자동 끄기 예정 시각이 있을 때만 한 줄 안내 */
export function autoStopNotice(s: VisionServerStatus): string | null {
  if (s.state !== 'READY' || s.activeParticipants > 0 || !s.autoStopAt) return null
  return `응시자가 없어 ${formatClock(s.autoStopAt)} 에 자동으로 꺼집니다`
}

export const activeParticipantsWarning = (n: number): string => `시험 중인 응시자가 ${n}명 있습니다`

/** 끄기 409 ACTIVE_PARTICIPANTS 본문이면 응시자 수, 아니면 null */
export function activeParticipantsFrom(err: unknown): number | null {
  if (!(err instanceof Error)) return null
  const e = err as Error & { status?: number; body?: unknown }
  if (e.status !== 409) return null
  const b = e.body as { code?: unknown; activeParticipants?: unknown } | null | undefined
  if (b?.code !== 'ACTIVE_PARTICIPANTS' || typeof b.activeParticipants !== 'number') return null
  return b.activeParticipants
}


/** 관리자 목록 한 줄. handled 는 서버가 준비됨이 되어 자동 처리됨인지 */
export type VisionServerRequest = {
  sessionId: number
  companyName: string | null
  sessionTitle: string
  startsAt: string
  requestedAt: string
  handled: boolean
  /** 회차 생성자에게 서버 준비 메일을 보낸 시각. 안 보냈으면 null */
  notifiedAt: string | null
}

/** 매니저 회차 화면의 읽기 전용 상태. NONE 이면 아무것도 보이지 않는다 */
export type VisionRequestState = 'NONE' | 'WAITING' | 'READY'

export const REQUEST_STATE_LABEL: Record<Exclude<VisionRequestState, 'NONE'>, string> = {
  WAITING: '추론 서버 준비 대기 중',
  READY: '추론 서버 준비됨',
}

/** 대기 중인 요청이 위로, 같은 상태끼리는 시험 시작이 빠른 순 */
export function sortRequests(list: VisionServerRequest[]): VisionServerRequest[] {
  return [...list].sort((a, b) => Number(a.handled) - Number(b.handled) || a.startsAt.localeCompare(b.startsAt))
}

/** 요청을 쌓는 동안(대기 중)은 빨리, 처리됨·없음이면 느리게 다시 불러온다 */
export const requestPollIntervalMs = (state: VisionRequestState | undefined): number =>
  state === 'WAITING' ? FAST_POLL_MS * 5 : SLOW_POLL_MS

/** 운영 규칙: 서버 추론 회차는 시작 1시간 전까지 관리자가 서버를 켠다. 응시자는 시작 30분 전부터 들어와 환경을 세팅한다 */
export const DEADLINE_LEAD_MS = 60 * 60_000
export const ENTRY_LEAD_MS = 30 * 60_000
/** 이 시간(기한 1시간 + 여유 30분)보다 시작이 가까우면 기한을 맞추기 어렵다 */
export const TIGHT_START_MS = DEADLINE_LEAD_MS + ENTRY_LEAD_MS

export const SERVER_VISION_NOTICE =
  '서버 추론 감독 회차는 플랫폼 관리자가 시작 1시간 전까지 추론 서버를 켭니다. 서버가 준비되면 회차를 만든 분께 메일로 알려 드립니다. 응시자는 시작 30분 전부터 입장해 카메라·휴대폰 연결과 환경 점검을 진행합니다.'
export const SERVER_VISION_TIGHT_WARNING =
  '시작까지 1시간 30분이 남지 않았습니다. 서버 준비가 늦어질 수 있으니 시작 시각을 늦추거나 플랫폼 관리자에게 미리 알려 주세요.'

/** 시작 시각이 지금부터 1시간 30분 이내(이미 지난 경우 포함)면 true. 시각을 읽을 수 없으면 false */
export const isTightForServerStart = (startMs: number, nowMs: number): boolean =>
  Number.isFinite(startMs) && startMs - nowMs < TIGHT_START_MS

export type DeadlineLevel = 'ok' | 'warn' | 'late'

/** 켜기 기한(시작 1시간 전)까지: 1시간 넘게 남으면 ok, 1시간 안이면 warn, 지나면 late */
export function deadlineLevel(remainingMs: number): DeadlineLevel {
  if (remainingMs < 0) return 'late'
  return remainingMs <= DEADLINE_LEAD_MS ? 'warn' : 'ok'
}

/** 1일 2시간 / 2시간 15분 / 40분 / 1분 미만. 분 미만은 버린다 */
export function formatSpan(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60_000))
  if (totalMin < 1) return '1분 미만'
  const d = Math.floor(totalMin / 1440)
  const h = Math.floor((totalMin % 1440) / 60)
  const m = totalMin % 60
  if (d > 0) return h > 0 ? `${d}일 ${h}시간` : `${d}일`
  if (h > 0) return m > 0 ? `${h}시간 ${m}분` : `${h}시간`
  return `${m}분`
}

/** 12/03 13:00 */
export function formatDeadlineClock(ms: number): string {
  const d = new Date(ms)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export type RequestDeadline = { level: DeadlineLevel; text: string }

/** 대기 중 요청의 기한 표시. 처리된 요청은 null. 시작 시각을 읽을 수 없어도 null */
export function requestDeadline(r: Pick<VisionServerRequest, 'startsAt' | 'handled'>, nowMs: number): RequestDeadline | null {
  if (r.handled) return null
  const startMs = Date.parse(r.startsAt)
  if (Number.isNaN(startMs)) return null
  const deadlineMs = startMs - DEADLINE_LEAD_MS
  const remaining = deadlineMs - nowMs
  const level = deadlineLevel(remaining)
  if (level === 'late') {
    const toStart = startMs - nowMs
    return { level, text: toStart > 0 ? `기한 지남 · 시작까지 ${formatSpan(toStart)}` : '기한 지남 · 이미 시작함' }
  }
  return { level, text: `켜기 기한 ${formatDeadlineClock(deadlineMs)} · ${formatSpan(remaining)} 남음` }
}

/** 알림 상태 한 줄: "알림 보냄 12/03 13:05" / "알림 전" */
export function noticeStatusText(r: Pick<VisionServerRequest, 'notifiedAt'>): string {
  if (!r.notifiedAt) return '알림 전'
  const ms = Date.parse(r.notifiedAt)
  return Number.isNaN(ms) ? '알림 보냄' : `알림 보냄 ${formatDeadlineClock(ms)}`
}

/** '켰다고 알리기'를 못 누르는 이유 (누를 수 있으면 null). 서버가 준비됨일 때만 보낸다 */
export function noticeBlockedReason(state: VisionServerState | undefined): string | null {
  if (state === 'READY') return null
  return state == null ? '추론 서버 상태를 확인하는 중입니다' : `추론 서버가 준비됨일 때만 알릴 수 있습니다 (지금: ${STATE_LABEL[state]})`
}
