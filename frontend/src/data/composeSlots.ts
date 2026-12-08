// 회차 빠른 구성의 순수 함수: 칸 상태, 제외 과제 id, 역량 이름·순서, 검색·필터.
// 화면·API 를 import 하지 않는다: node 단위 테스트(tests/*.mjs)에서도 불러 쓴다.
import { STATS } from './stats.ts'

export type ComposeFormat = 'CODE' | 'DOC'

export type ComposeTask = {
  id: string
  code: string
  title: string
  summary: string
  track: 'DEV' | 'BIZ'
  format: ComposeFormat
  minutes: number
  competencies: string[]
  otherCompanyUses: number
  usedByMyCompany: boolean
  /** 노출 단계와 이 과제를 쓴 회사 수. 옛 서버는 보내지 않는다 */
  exposure?: 'LOW' | 'WARN' | 'HIGH' | null
  exposureCompanies?: number | null
}

/** suggest 응답의 칸 하나 */
export type ComposeSlotResponse = {
  index: number
  format: ComposeFormat
  minutes: number
  task: ComposeTask | null
  candidates: number
}

/** 화면의 칸 하나. 후보가 없으면 task 가 null */
export type ComposeSlot = ComposeSlotResponse

export const FORMAT_NAME: Record<ComposeFormat, string> = { CODE: '코드', DOC: '문서' }

/** 역량 key(usage, control …) 또는 이미 이름('AI 활용력')으로 온 값을 key 로 바꾼다. 모르면 null */
export function competencyKey(value: string): string | null {
  const hit = STATS.find((s) => s.key === value || s.name === value)
  return hit ? hit.key : null
}

/** 역량별 지정 색(STATS.color, 리포트와 대시보드와 같다). key 나 이름 모두 받고, 모르면 null */
export function competencyColor(value: string): string | null {
  const hit = STATS.find((s) => s.key === value || s.name === value)
  return hit ? hit.color : null
}

/** 쉬운 이름. 모르는 값은 그대로 */
export function competencyName(value: string): string {
  const hit = STATS.find((s) => s.key === value || s.name === value)
  return hit ? hit.name : value
}

/** 칸 카드나 줄에 보일 역량 이름 최대 n개 */
export function topCompetencyNames(values: string[] | null | undefined, n = 2): string[] {
  return (values ?? []).slice(0, n).map(competencyName)
}

/** 응답의 칸을 index 순서대로 정리한다 */
export function slotsFromResponse(res: { slots: ComposeSlotResponse[] }): ComposeSlot[] {
  return [...res.slots].sort((a, b) => a.index - b.index)
}

/** 다른 과제로 바꿀 때 서버에 알려 줄 제외 id: 지금 칸들에 들어 있는 과제 전부(바꿀 칸 포함) */
export function excludeTaskIds(slots: ComposeSlot[]): string[] {
  return [...new Set(slots.flatMap((s) => (s.task ? [s.task.id] : [])))]
}

/** index 칸의 과제를 새로 받은 과제로 바꾼다(다른 칸은 그대로). 후보가 없으면 task 가 null 이 된다 */
export function replaceSlot(slots: ComposeSlot[], index: number, task: ComposeTask | null, candidates: number): ComposeSlot[] {
  return slots.map((s) => (s.index === index ? { ...s, task, candidates } : s))
}

/** 칸들이 고른 과제 id (칸 순서, 중복 없음) */
export function composedIds(slots: ComposeSlot[]): string[] {
  return excludeTaskIds(slots)
}

export function totalMinutesOf(slots: ComposeSlot[]): number {
  return slots.reduce((n, s) => n + (s.task?.minutes ?? 0), 0)
}

/**
 * 선택 목록에 빠른 구성 결과를 넣는다. 지난번 빠른 구성이 넣은 과제(prev)만 빼고,
 * 새 결과(next)를 맨 앞에 두며 직접 고른 과제는 그 뒤에 그대로 둔다.
 */
export function applyComposed(selected: string[], prev: string[], next: string[]): string[] {
  const old = new Set(prev)
  const rest = selected.filter((id) => !old.has(id) && !next.includes(id))
  return [...next, ...rest]
}

/** 회차 상세: 중점 역량 이름 2개를 맨 앞으로 옮기고 focus 표시를 붙인다. 나머지는 원래 순서 */
export function focusFirst<T extends { name: string }>(
  cols: T[],
  focusValues: string[] | null | undefined,
  n = 2,
): (T & { focus: boolean })[] {
  const focusNames = new Set((focusValues ?? []).slice(0, n).map(competencyName))
  const marked = cols.map((c) => ({ ...c, focus: focusNames.has(c.name) }))
  return [...marked.filter((c) => c.focus), ...marked.filter((c) => !c.focus)]
}

/** 다른 회사가 쓴 횟수와 우리 회사 사용 여부를 말로 바꾼다. 칸이 없으면 보이지 않는다 */
export function exposureLabels(t: { otherCompanyUses?: number | null; usedByMyCompany?: boolean | null }): string[] {
  const out: string[] = []
  if (typeof t.otherCompanyUses === 'number' && t.otherCompanyUses > 0) out.push(`다른 회사 ${t.otherCompanyUses}회 사용`)
  if (t.usedByMyCompany) out.push('우리 회사 사용함')
  return out
}

type Searchable = { title: string; summary?: string | null; competencies?: string[] | null }

/** 직접 고르기: 제목과 요약에서 찾고, 역량 필터(key)가 있으면 그 역량을 가진 과제만 남긴다 */
export function filterTasks<T extends Searchable>(tasks: T[], query: string, competency: string | null): T[] {
  const q = query.trim()
  return tasks.filter((t) => {
    if (competency && !(t.competencies ?? []).some((c) => competencyKey(c) === competency)) return false
    if (!q) return true
    return t.title.includes(q) || (t.summary ?? '').includes(q)
  })
}

export const canSuggest = (job: string | null, total: number | null, focus: string | null) => !!job && !!total && !!focus
