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
  history: MonitoringPoint[]
}

export type HealthLevel = 'ok' | 'warn' | 'alert'
export type HealthItem = { label: string; level: HealthLevel; detail: string }

/** 사진을 이 비율(%) 넘게 버리면 주의 (부하 측정에서 0%였으므로 평소엔 거의 안 보인다) */
export const DROPPED_WARN_PERCENT = 5

/** 이 값을 넘으면 주의로 본다 (운영 경고 monitoring/alerts.yml 의 채점 적체 20건과 같은 기준) */
export const GRADING_PENDING_WARN = 20
export const HEAP_WARN_RATIO = 0.85
export const CPU_WARN_PERCENT = 85

export const percentOf = (part: number, whole: number): number => (whole > 0 ? Math.min(100, (part / whole) * 100) : 0)

/** 항목별 상태. 한 줄로 "지금 괜찮은가"를 보여 주는 데 쓴다 */
export function healthItems(c: Monitoring['current'], exam?: ExamMetrics, live?: Monitoring['live']): HealthItem[] {
  const heap = percentOf(c.heapUsedMb, c.heapMaxMb)
  const items: HealthItem[] = [
    {
      label: '메모리',
      level: heap >= HEAP_WARN_RATIO * 100 ? 'warn' : 'ok',
      detail: `힙 ${heap.toFixed(0)}% 사용`,
    },
    {
      label: 'CPU',
      level: c.cpuPercent >= CPU_WARN_PERCENT ? 'warn' : 'ok',
      detail: `${c.cpuPercent.toFixed(0)}% 사용`,
    },
    {
      label: 'DB 연결',
      level: c.dbPending > 0 ? 'warn' : 'ok',
      detail: c.dbPending > 0 ? `${c.dbPending}건 연결을 기다림` : `${c.dbActive}/${c.dbMax} 사용`,
    },
  ]
  if (c.gradingPending != null) {
    items.push({
      label: '채점 대기',
      level: c.gradingPending > GRADING_PENDING_WARN ? 'warn' : 'ok',
      detail: `${c.gradingPending}건`,
    })
  }
  if (c.scoringQueueUp != null) {
    items.push({
      label: '채점 큐',
      level: c.scoringQueueUp ? 'ok' : 'alert',
      detail: c.scoringQueueUp ? '연결됨' : '연결 끊김',
    })
  }
  if (exam) items.push(...examHealth(exam, live))
  return items
}

export const VISION_LABEL: Record<VisionState, string> = {
  OFF: '꺼짐',
  STARTING: '켜는 중',
  READY: '준비됨',
  STOPPING: '끄는 중',
  ERROR: '오류',
}

/** 실전 시험 쪽 상태. 서버 추론 회차가 진행 중인데 추론 서버가 준비됨이 아니면 확인 필요 */
export function examHealth(exam: ExamMetrics, live?: Monitoring['live']): HealthItem[] {
  const items: HealthItem[] = []
  const v = exam.vision
  if (v) {
    const needed = (live?.serverVisionSessions ?? 0) > 0
    const level: HealthLevel = v.state === 'ERROR' || (needed && v.state !== 'READY') ? 'alert' : 'ok'
    items.push({ label: '추론 서버', level, detail: VISION_LABEL[v.state] })
  }
  const a = exam.autoSubmit
  items.push({
    label: '자동 제출',
    level: a.failed > 0 || a.retryingSessions > 0 ? 'warn' : 'ok',
    detail: a.retryingSessions > 0 ? `${a.retryingSessions}개 회차 재시도 중` : a.failed > 0 ? `실패 ${a.failed}건` : '이상 없음',
  })
  const f = exam.frames
  items.push({
    label: '감독 사진',
    level: f.droppedPercent > DROPPED_WARN_PERCENT || f.failed > 0 ? 'warn' : 'ok',
    detail: f.sent + f.failed + f.dropped === 0 ? '아직 없음' : `버림 ${f.droppedPercent}%`,
  })
  return items
}

/** 밀리초를 사람이 읽는 길이로 (1초 미만은 ms, 그 위는 초) */
export function formatMs(ms: number): string {
  return ms < 1000 ? `${Math.round(ms)}ms` : `${(ms / 1000).toFixed(1)}초`
}

export function overallLevel(items: HealthItem[]): HealthLevel {
  if (items.some((i) => i.level === 'alert')) return 'alert'
  return items.some((i) => i.level === 'warn') ? 'warn' : 'ok'
}

export const OVERALL_LABEL: Record<HealthLevel, string> = { ok: '정상', warn: '주의', alert: '확인 필요' }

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
