// 접힌 감독 패널에 보여 줄 색 단계. 최근 5분 동안 기록된 경고 수로 정한다. (순수 함수)
import type { CamViolation } from './events.ts'

export type AlertLevel = 'green' | 'yellow' | 'red'

export const ALERT_WINDOW_MS = 5 * 60 * 1000
const RED_COUNT = 3
/** 1건이어도 곧바로 빨강인 유형 */
const SEVERE_TYPES: ReadonlySet<string> = new Set(['PHONE', 'MULTI_FACE'])

export interface AlertSummary {
  level: AlertLevel
  count: number
}

export function summarizeAlerts(log: readonly Pick<CamViolation, 'type' | 'ts'>[], now: number): AlertSummary {
  const recent = log.filter((v) => now - v.ts <= ALERT_WINDOW_MS)
  const count = recent.length
  if (count >= RED_COUNT || recent.some((v) => SEVERE_TYPES.has(v.type))) return { level: 'red', count }
  return { level: count > 0 ? 'yellow' : 'green', count }
}
