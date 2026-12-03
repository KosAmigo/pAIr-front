// 실전 과제 노출 관리의 순수 함수: 배지 판정, 같은 칸 남은 과제 강조, 과제 생성 화면 주소.
// 화면·API 를 import 하지 않는다: node 단위 테스트(tests/*.mjs)에서도 불러 쓴다.

/** 이 과제를 쓴 회사 수로 백엔드가 정한 단계. LOW 는 표시 없음 */
export type Exposure = 'LOW' | 'WARN' | 'HIGH'
export type ExposureFormat = 'CODE' | 'DOC' | 'QUIZ'

/** GET /api/admin/tasks/exposure 의 줄 하나 */
export type ExposureItem = {
  code: string
  title: string
  track: 'DEV' | 'BIZ'
  format: ExposureFormat
  minutes: number
  exposure: Exposure
  exposureCompanies: number
  lastUsedAt: string | null
  status: 'HIDDEN' | 'OPEN' | 'CLOSED'
  /** 같은 칸(직군 + 형식 + 시간)에 아직 노출 적은 과제가 몇 개 남았는지 */
  freshInSlot: number
}

export type ExposureResponse = { warnCompanies: number; highCompanies: number; items: ExposureItem[] }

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

export type FreshTone = 'alert' | 'caution' | 'normal'

/** 같은 칸에 남은 새 과제가 0개면 alert, 1개면 caution 으로 강조한다 */
export function freshToneOf(n: number | null | undefined): FreshTone {
  if (typeof n !== 'number') return 'normal'
  return n <= 0 ? 'alert' : n === 1 ? 'caution' : 'normal'
}

export const freshLabel = (n: number) => `같은 칸 남은 과제 ${Math.max(0, n)}개`

/** 목록 위 기준 문구. 응답의 값으로 만든다 */
export const criteriaText = (warn: number, high: number) => `${warn}곳 이상 노출 많음, ${high}곳 이상 교체 필요`

const LEVEL_RANK: Record<Exposure, number> = { HIGH: 0, WARN: 1, LOW: 2 }

/** 교체 필요가 먼저, 같은 단계에서는 많이 쓰인 과제가 먼저. 원래 순서는 같을 때 유지한다 */
export function sortExposureItems(items: ExposureItem[]): ExposureItem[] {
  return items
    .map((it, i) => ({ it, i }))
    .sort((a, b) => (LEVEL_RANK[a.it.exposure] ?? 3) - (LEVEL_RANK[b.it.exposure] ?? 3) || b.it.exposureCompanies - a.it.exposureCompanies || a.i - b.i)
    .map((x) => x.it)
}

/** 노출 관리 탭에 붙일 숫자: 교체 필요가 있으면 그 수, 없으면 전체 줄 수 */
export function exposureTabCount(items: ExposureItem[]): { n: number; urgent: boolean } {
  const high = items.filter((t) => t.exposure === 'HIGH').length
  return high > 0 ? { n: high, urgent: true } : { n: items.length, urgent: false }
}

/** 마지막 사용일(ISO)을 '2026년 12월 3일' 로. 없거나 읽을 수 없으면 '사용 기록 없음' */
export function formatLastUsed(iso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '')
  return m ? `${m[1]}년 ${Number(m[2])}월 ${Number(m[3])}일` : '사용 기록 없음'
}

const GEN_MINUTES = [20, 40, 60]

/** 같은 칸 생성: 과제 생성 화면을 직군·시간·용도(실전)가 채워진 채로 연다 */
export function genHref(t: { track: 'DEV' | 'BIZ'; minutes: number }): string {
  const p = new URLSearchParams({ track: t.track })
  if (GEN_MINUTES.includes(t.minutes)) p.set('minutes', String(t.minutes))
  p.set('usage', 'LIVE')
  return `/console/tasks/new?${p.toString()}`
}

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
