// 실전 과제 노출 배지 판정과 과제 생성 화면 미리 채우기(노출 관리는 백엔드가 자동으로 한다).
// 화면·API 를 import 하지 않는다: node 단위 테스트(tests/*.mjs)에서도 불러 쓴다.

/** 이 과제를 쓴 회사 수로 백엔드가 정한 단계. LOW 는 표시 없음 */
export type Exposure = 'LOW' | 'WARN' | 'HIGH'

export type ExposureBadgeInfo = { level: 'WARN' | 'HIGH'; label: string; tip: string | null }

const BADGE_LABEL = { WARN: '노출 많음', HIGH: '교체 필요' } as const

/** 배지로 보일 단계. 칸이 없거나 LOW 거나 모르는 값이면 null(표시 없음) */
export function exposureLevelOf(t: { exposure?: string | null }): 'WARN' | 'HIGH' | null {
  return t.exposure === 'WARN' || t.exposure === 'HIGH' ? t.exposure : null
}

/** 마우스를 올리면 보일 말. 회사 수를 모르면 null */
export function exposureTip(companies: number | null | undefined): string | null {
  return typeof companies === 'number' && companies >= 0 ? `${companies}개 회사가 사용` : null
}

export function exposureBadgeOf(t: { exposure?: string | null; exposureCompanies?: number | null }): ExposureBadgeInfo | null {
  const level = exposureLevelOf(t)
  if (!level) return null
  return { level, label: BADGE_LABEL[level], tip: exposureTip(t.exposureCompanies) }
}

/** 빠른 구성 칸 중 교체 필요(HIGH) 과제가 채워진 칸이 있는지 */
export function hasHighInSlots(slots: { task: { exposure?: string | null } | null }[]): boolean {
  return slots.some((s) => s.task?.exposure === 'HIGH')
}

export const HIGH_FILLED_NOTICE = '다른 후보가 없어 교체 필요 과제를 넣었어요'

export type GenPrefill = { track?: 'DEV' | 'BIZ'; minutes?: 20 | 40 | 60; usage?: 'SELF' | 'LIVE' }

/** 과제 생성 화면 주소 쿼리에서 미리 채울 값을 읽는다. 모르는 값은 버린다 */
export function parseGenPrefill(search: string | URLSearchParams): GenPrefill {
  const p = typeof search === 'string' ? new URLSearchParams(search) : search
  const out: GenPrefill = {}
  const track = p.get('track')
  if (track === 'DEV' || track === 'BIZ') out.track = track
  const minutes = Number(p.get('minutes'))
  if (minutes === 20 || minutes === 40 || minutes === 60) out.minutes = minutes
  const usage = p.get('usage')
  if (usage === 'SELF' || usage === 'LIVE') out.usage = usage
  return out
}
