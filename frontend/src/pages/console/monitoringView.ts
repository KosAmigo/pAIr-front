// 서버 현황 화면 계산 (GET /api/admin/monitoring). 화면 없이 테스트할 수 있게 값 계산만 모았다.

export type MonitoringPoint = {
  at: string
  requestsPerSec: number
  errorsPerSec: number
  avgResponseMs: number
  heapUsedMb: number
  cpuPercent: number
  dbActive: number
  framesPerSec: number
}

export type VisionState = 'OFF' | 'STARTING' | 'READY' | 'STOPPING' | 'ERROR'

export type ExamMetrics = {
  vision: { state: VisionState; gpuName: string | null; uptimeSeconds: number; costUsd: number | null; activeParticipants: number } | null
  autoSubmit: { closedSessions: number; submitted: number; failed: number; retryingSessions: number; avgLagMs: number; maxLagMs: number }
  frames: { sent: number; failed: number; dropped: number; droppedPercent: number; sendAvgMs: number; sendMaxMs: number }
}

export type Monitoring = {
  sampledAt: string
  uptimeSeconds: number
  current: {
    heapUsedMb: number
    heapMaxMb: number
    cpuPercent: number
    dbActive: number
    dbPending: number
    dbMax: number
    gradingPending: number | null
    sandboxRunning: number | null
    scoringQueueUp: boolean | null
  }
  live: { sessions: number; serverVisionSessions: number }
  exam: ExamMetrics
  health: HealthItem[]
  history: MonitoringPoint[]
}

/** 판단은 서버(MonitoringHealthService)가 하고 화면은 그대로 보여 준다 */
export type HealthLevel = 'OK' | 'WARN' | 'ALERT'
export type HealthItem = { label: string; level: HealthLevel; detail: string }

export const percentOf = (part: number, whole: number): number => (whole > 0 ? Math.min(100, (part / whole) * 100) : 0)

export const VISION_LABEL: Record<VisionState, string> = {
  OFF: '꺼짐',
  STARTING: '켜는 중',
  READY: '준비됨',
  STOPPING: '끄는 중',
  ERROR: '오류',
}

/** 밀리초를 사람이 읽는 길이로 (1초 미만은 ms, 그 위는 초) */
export function formatMs(ms: number): string {
  return ms < 1000 ? `${Math.round(ms)}ms` : `${(ms / 1000).toFixed(1)}초`
}

export function overallLevel(items: HealthItem[]): HealthLevel {
  if (items.some((i) => i.level === 'ALERT')) return 'ALERT'
  return items.some((i) => i.level === 'WARN') ? 'WARN' : 'OK'
}

export const OVERALL_LABEL: Record<HealthLevel, string> = { OK: '정상', WARN: '주의', ALERT: '확인 필요' }

/** 꺾은선 SVG path. 값이 하나뿐이면 가로선. max 를 주면 그 값을 맨 위로, 없으면 데이터 최댓값(0 이면 1) */
export function linePath(values: number[], width: number, height: number, max?: number): string {
  if (values.length === 0) return ''
  const top = max ?? Math.max(...values, 0)
  const scale = top > 0 ? top : 1
  const stepX = values.length > 1 ? width / (values.length - 1) : 0
  return values
    .map((v, i) => {
      const x = values.length > 1 ? i * stepX : 0
      const y = height - (Math.min(Math.max(v, 0), scale) / scale) * height
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join(' ')
}

export function formatUptime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const d = Math.floor(total / 86400)
  const h = Math.floor((total % 86400) / 3600)
  const m = Math.floor((total % 3600) / 60)
  if (d > 0) return `${d}일 ${h}시간`
  if (h > 0) return `${h}시간 ${m}분`
  return `${m}분`
}

/** 가장 최근 점의 값 (기록이 없으면 0) */
export const lastOf = (values: number[]): number => (values.length > 0 ? values[values.length - 1] : 0)
