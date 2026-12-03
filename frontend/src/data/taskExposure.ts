// 실전 과제 노출 배지 판정과 과제 생성 화면 미리 채우기(노출 관리는 백엔드가 자동으로 한다).
// 화면·API 를 import 하지 않는다: node 단위 테스트(tests/*.mjs)에서도 불러 쓴다.

/** 이 과제를 쓴 회사 수로 백엔드가 정한 단계. LOW 는 표시 없음 */
export type Exposure = 'LOW' | 'WARN' | 'HIGH'
export type ExposureFormat = 'CODE' | 'DOC'

/** GET /api/admin/tasks/exposure 의 줄 하나. retired* 와 selfTaskCode 는 없을 수 있다 */
export type ExposureItem = {
  code: string
  title: string
  track: 'DEV' | 'BIZ'
  format: ExposureFormat
  minutes: number
  exposure: Exposure
  exposureCompanies: number
  lastUsedAt: string | null
  /** 자동 은퇴(교체)로 실전에서 빠졌는지 */
  retired?: boolean
  retiredAt?: string | null
  /** 은퇴하며 옮겨 공개된 자가진단 과제 code */
  selfTaskCode?: string | null
  /** 같은 칸(직군 + 형식 + 시간)에 아직 노출 적은 과제가 몇 개 남았는지 */
  freshInSlot: number
}

export type ExposureResponse = { warnCompanies?: number; highCompanies?: number; items: ExposureItem[] }

/** 은퇴 탭에 보일 줄: retired 만, 최근 은퇴가 먼저(날짜 없으면 뒤), 같으면 원래 순서 */
export function retiredItems(items: ExposureItem[]): ExposureItem[] {
  return items
    .map((it, i) => ({ it, i, at: it.retiredAt ? Date.parse(it.retiredAt) || 0 : 0 }))
    .filter((x) => x.it.retired === true)
    .sort((a, b) => b.at - a.at || a.i - b.i)
    .map((x) => x.it)
}

export type FreshTone = 'alert' | 'caution' | 'normal'

/** 같은 칸에 남은 새 과제가 0개면 alert, 1개면 caution 으로 강조한다 */
export function freshToneOf(n: number | null | undefined): FreshTone {
  if (typeof n !== 'number') return 'normal'
  return n <= 0 ? 'alert' : n === 1 ? 'caution' : 'normal'
}

export const freshLabel = (n: number) => `같은 칸 남은 과제 ${Math.max(0, n)}개`

/** 날짜(ISO)를 '2026년 12월 3일' 로. 없거나 읽을 수 없으면 fallback (기본 '사용 기록 없음') */
export function formatDay(iso: string | null | undefined, fallback = '사용 기록 없음'): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '')
  return m ? `${m[1]}년 ${Number(m[2])}월 ${Number(m[3])}일` : fallback
}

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
