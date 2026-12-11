import type { AdminQuestion, ConsoleTaskSummary, TaskUsage } from '../consoleApi'
import type { TaskLanguage } from '../api'
import type { Question } from './questions'

export type TaskTab = 'draft' | 'public' | 'private'
export const TAB_LABEL: Record<TaskTab, string> = { draft: '검수 전', public: '자가진단', private: '실전' }
export const TAB_HINT: Record<TaskTab, string> = {
  draft: '어디에도 안 보여요. 사람이 확인해야 해요',
  public: '누구나 자가진단에서 풀 수 있어요',
  private: '회차에만 쓰고 자가진단에는 안 보여요',
}

type Row = Pick<ConsoleTaskSummary, 'status' | 'usage'>

export function tabOf(t: Row): TaskTab {
  if (t.status === 'HIDDEN') return 'draft'
  return t.usage === 'LIVE' ? 'private' : 'public'
}

export const isClosed = (t: Pick<ConsoleTaskSummary, 'status'>) => t.status === 'CLOSED'

export function countTabs(list: Row[]): Record<TaskTab, number> {
  const c: Record<TaskTab, number> = { draft: 0, public: 0, private: 0 }
  for (const t of list) c[tabOf(t)]++
  return c
}

export const TAB_ORDER: TaskTab[] = ['draft', 'public', 'private']
export const firstTab = (counts?: Record<TaskTab, number>): TaskTab => (!counts || counts.draft > 0 ? 'draft' : 'public')

const SUFFIX_LANGUAGE: Record<string, TaskLanguage> = { py: 'python', cpp: 'cpp' }
const variantSuffix = /-(py|cpp)$/

/**
 * 언어판(-py, -cpp)을 기준 과제 한 줄로 묶는다. 새 백엔드는 이미 묶어서 주므로 그대로 두고,
 * 옛 백엔드 응답(언어판이 따로 옴)일 때만 code 접미사로 묶는다.
 */
export function groupVariants(list: ConsoleTaskSummary[]): ConsoleTaskSummary[] {
  const ids = new Set(list.map((t) => t.id))
  const folded = new Map<string, ConsoleTaskSummary[]>()
  const base: ConsoleTaskSummary[] = []
  for (const t of list) {
    const m = variantSuffix.exec(t.id)
    const baseId = m ? t.id.slice(0, m.index) : null
    if (baseId && ids.has(baseId)) folded.set(baseId, [...(folded.get(baseId) ?? []), t])
    else base.push(t)
  }
  if (folded.size === 0) return base
  return base.map((t) => {
    const more = folded.get(t.id)
    if (!more || t.variants?.length) return t
    const langs = more.map((v) => SUFFIX_LANGUAGE[variantSuffix.exec(v.id)![1]])
    return { ...t, variants: more.map((v) => v.id), languages: t.languages?.length ? t.languages : ['java', ...langs] }
  })
}

/** 언어판 code(-py, -cpp)면 기준 과제 code, 아니면 그대로 */
export const baseTaskId = (id: string): string => id.replace(variantSuffix, '')

/** 언어판 code 접미사로 알 수 있는 언어. 기준 과제 code 면 null */
export function codeVariantLanguage(id: string): TaskLanguage | null {
  const m = variantSuffix.exec(id)
  return m ? SUFFIX_LANGUAGE[m[1]] : null
}

/** 회차 과제 이름표용: 언어판 id 도 기준 과제 줄을 가리키게 한다(언어판 id 로 저장된 옛 회차 대비) */
export function withVariantAliases(list: ConsoleTaskSummary[]): Map<string, ConsoleTaskSummary> {
  const map = new Map<string, ConsoleTaskSummary>()
  for (const t of list) {
    map.set(t.id, t)
    for (const v of t.variants ?? []) if (!map.has(v)) map.set(v, t)
  }
  return map
}

/** 과제별 통계 줄을 기준 과제 하나로 합친다. 평균은 채점 수로 가중한다 */
export function foldStatsTasks<T extends { taskId: string; title: string; scored: number; averageScore: number | null }>(rows: T[]): T[] {
  const out = new Map<string, T & { sum: number; withScore: number }>()
  for (const r of rows) {
    const id = baseTaskId(r.taskId)
    const cur = out.get(id)
    const n = r.averageScore == null ? 0 : r.scored
    const sum = (r.averageScore ?? 0) * n
    if (!cur) out.set(id, { ...r, taskId: id, sum, withScore: n })
    else {
      cur.scored += r.scored
      cur.sum += sum
      cur.withScore += n
      if (r.taskId === id) cur.title = r.title
    }
  }
  return [...out.values()]
    .map(({ sum, withScore, ...r }) => ({ ...r, averageScore: withScore > 0 ? sum / withScore : null }) as unknown as T)
    .sort((a, b) => b.scored - a.scored)
}

export type Track = 'DEV' | 'BIZ'
export type TrackFilter = 'ALL' | Track

export const trackOf = (t: Pick<ConsoleTaskSummary, 'type' | 'track'>): Track => t.track ?? (t.type === 'biz' ? 'BIZ' : 'DEV')
export const TRACK_LABEL: Record<Track, string> = { DEV: '개발', BIZ: '비개발' }

export const madeAt = (t: Pick<ConsoleTaskSummary, 'createdAt' | 'updatedAt' | 'publishedAt'>) =>
  t.createdAt ?? t.updatedAt ?? t.publishedAt ?? null

/**
 * 검색용 글자 정리: NFKC(맥에서 붙여 넣은 풀어쓴 한글·전각 글자를 같은 글자로)로 맞추고,
 * 공백(눈에 안 보이는 글자 포함)과 하이픈·밑줄(코드 A-22 = A22)을 모두 없애고 소문자로
 */
const CHOSEONG = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
export const normalizeSearch = (s: string | null | undefined) =>
  (s ?? '')
    .normalize('NFKC')
    // NFKC 는 자음 글자(ㅋ)를 첫소리 낱자(U+110F)로 바꾸므로 다시 자음 글자로 돌린다
    .replace(/[\u1100-\u1112]/g, (c) => CHOSEONG[c.charCodeAt(0) - 0x1100])
    .replace(/[\s_\-\u200b-\u200d\ufeff]+/g, '')
    .toLowerCase()

const toChoseong = (s: string) =>
  Array.from(s, (ch) => {
    const c = ch.charCodeAt(0) - 0xac00
    return c >= 0 && c <= 11171 ? CHOSEONG[Math.floor(c / 588)] : ch
  }).join('')
const isJamoOnly = (s: string) => s !== '' && /^[ㄱ-ㅎ]+$/.test(s)

const searchWords = (t: Pick<ConsoleTaskSummary, 'status' | 'usage' | 'type' | 'track'>) => [
  TRACK_LABEL[trackOf(t)],
  TAB_LABEL[tabOf(t)],
  isClosed(t) ? '내림 닫힘' : '',
]

type SearchRow = Pick<ConsoleTaskSummary, 'title' | 'id' | 'summary' | 'category'> &
  Partial<Pick<ConsoleTaskSummary, 'status' | 'usage' | 'type' | 'track'>>

export function matchesQuery(t: SearchRow, q: string, categoryName?: (key: string) => string): boolean {
  const n = normalizeSearch(q)
  if (!n) return true
  const extra = t.status ? searchWords({ status: t.status, usage: t.usage ?? 'SELF', type: t.type ?? 'dev', track: t.track }) : []
  const fields = [t.title, t.summary, t.category, t.category && categoryName ? categoryName(t.category) : '', t.id, ...extra]
    .map(normalizeSearch)
    .filter(Boolean)
  const hit = (needle: string) => fields.some((f) => f.includes(needle) || (isJamoOnly(needle) && toChoseong(f).includes(needle)))
  if (hit(n)) return true
  const words = q.normalize('NFKC').split(/\s+/).filter(Boolean)
  return words.length > 1 && words.every((w) => hit(normalizeSearch(w)))
}

/** 검수 전 탭의 자동 검사 필터. 검사 기록이 없는 과제(손으로 만든 과제)는 'ALL' 에만 나온다 */
export type CheckFilter = 'ALL' | 'pass' | 'fail'
export const CHECK_LABEL: Record<CheckFilter, string> = { ALL: '전체', pass: '검사 통과', fail: '검사 실패' }

export function filterTasks<T extends ConsoleTaskSummary>(
  list: T[],
  f: { tab: TaskTab; track: TrackFilter; q: string; check?: CheckFilter },
  categoryName?: (key: string) => string,
): T[] {
  const check = f.tab === 'draft' ? (f.check ?? 'ALL') : 'ALL'
  return list
    .filter((t) => tabOf(t) === f.tab)
    .filter((t) => f.track === 'ALL' || trackOf(t) === f.track)
    .filter((t) => check === 'ALL' || checkBadge(t) === check)
    .filter((t) => matchesQuery(t, f.q, categoryName))
    .sort((a, b) => (madeAt(b) ?? '').localeCompare(madeAt(a) ?? ''))
}

export function checkBadge(t: Pick<ConsoleTaskSummary, 'generated' | 'checksOk'>): 'pass' | 'fail' | null {
  if (!t.generated || t.checksOk == null) return null
  return t.checksOk ? 'pass' : 'fail'
}

export function usageLock(t: Pick<ConsoleTaskSummary, 'status' | 'parentId'>): string | null {
  if (t.status !== 'HIDDEN') return '공개한 과제는 용도를 바꿀 수 없어요. 숨긴 뒤에도 공개한 적이 있으면 바뀌지 않아요.'
  if (t.parentId) return '다른 과제의 복사본이라 용도를 바꿀 수 없어요.'
  return null
}

export type UsageState = { usage: TaskUsage; saving: boolean; prev: TaskUsage | null; error: string | null }
export type UsageAction =
  | { type: 'request'; usage: TaskUsage }
  | { type: 'success'; usage: TaskUsage }
  | { type: 'fail'; error: string }
  | { type: 'reset'; usage: TaskUsage }

export function usageReducer(s: UsageState, a: UsageAction): UsageState {
  switch (a.type) {
    case 'request':
      if (s.saving || a.usage === s.usage) return s
      return { usage: a.usage, saving: true, prev: s.usage, error: null }
    case 'success':
      return { usage: a.usage, saving: false, prev: null, error: null }
    case 'fail':
      return { usage: s.prev ?? s.usage, saving: false, prev: null, error: a.error }
    case 'reset':
      return { usage: a.usage, saving: false, prev: null, error: null }
  }
}

export function usageErrorMessage(e: unknown): string {
  const status = (e as { status?: number } | null)?.status
  if (status === 409) return '공개한 적 있는 과제이거나 복사본이라 용도를 바꿀 수 없어요.'
  if (status === 403) return '관리자만 용도를 바꿀 수 있어요.'
  if (status === 404) return '용도 바꾸기 기능이 아직 서버에 없어요. 백엔드를 최신으로 받아 주세요.'
  return e instanceof Error ? e.message : '용도를 바꾸지 못했어요.'
}

export function toCandidateQuestion(q: AdminQuestion): Question {
  return {
    id: q.id,
    seq: q.seq,
    type: q.type,
    content: q.content,
    points: q.points,
    choices: [...q.choices].sort((a, b) => a.seq - b.seq).map(({ id, seq, content }) => ({ id, seq, content })),
    answer: null,
  }
}
