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

// ── 켜기 요청 (GET /api/admin/vision-server/requests, GET /api/console/sessions/{id}/vision-server-request) ──

/** 관리자 목록 한 줄. handled 는 서버가 준비됨이 되어 자동 처리됨인지 */
export type VisionServerRequest = {
  sessionId: number
  companyName: string | null
  sessionTitle: string
  startsAt: string
  requestedAt: string
  handled: boolean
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
