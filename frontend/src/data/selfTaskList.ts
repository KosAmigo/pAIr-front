import { baseTaskId, matchesQuery } from './taskBoard.ts'

// 자가진단 과제 목록(/tasks)의 탭, 검색, 시간 칩 로직. 화면 없이 테스트할 수 있게 순수 함수로 둔다.

export const TIME_STEPS = [20, 40, 60] as const
export type TimeStep = (typeof TIME_STEPS)[number]
export type TrackTab = 'dev' | 'biz'
export const TRACK_TABS: TrackTab[] = ['dev', 'biz']
export const TRACK_TAB_LABEL: Record<TrackTab, string> = { dev: '개발', biz: '비개발' }
export const DEFAULT_TRACK: TrackTab = 'dev'
export const isTrackTab = (v: unknown): v is TrackTab => v === 'dev' || v === 'biz'

export type ListTask = { id: string; type: 'dev' | 'biz'; title: string; minutes: number; description?: string[]; origin?: string | null }

/** 분을 가장 가까운 20/40/60 칸으로 */
export const timeBucket = (m: number): TimeStep => TIME_STEPS.reduce((best, x) => (Math.abs(x - m) < Math.abs(best - m) ? x : best))

export const allTimes = (): Set<TimeStep> => new Set(TIME_STEPS)

/** 칩 하나를 켜고 끈다. 전부 꺼지면 필터가 없는 것과 같으므로 전부 켠 상태로 돌린다 */
export function toggleTime(selected: ReadonlySet<TimeStep>, step: TimeStep): Set<TimeStep> {
  const next = new Set(selected)
  if (next.has(step)) next.delete(step)
  else next.add(step)
  return next.size === 0 ? allTimes() : next
}

/** 옛 백엔드는 언어판(-py, -cpp)을 따로 주므로, 기준 과제가 목록에 있으면 언어판 줄은 뺀다 */
export function hideFoldedVariants<T extends { id: string }>(list: T[]): T[] {
  const ids = new Set(list.map((t) => t.id))
  return list.filter((t) => {
    const base = baseTaskId(t.id)
    return base === t.id || !ids.has(base)
  })
}

export type ListView<T> = {
  /** 화면에 보일 과제 */
  rows: T[]
  /** 탭마다 개수. 검색어가 있으면 검색에 걸린 것만, 시간 칩은 항상 반영 */
  counts: Record<TrackTab, number>
  searching: boolean
}

/** 기출 과제(실전에서 옮겨 온 과제)가 하나라도 있는가. 없으면 필터 칩을 숨긴다 */
export const hasLiveOrigin = (tasks: { origin?: string | null }[]): boolean => tasks.some((t) => t.origin === 'LIVE_RETIRED')

export function viewTasks<T extends ListTask>(
  tasks: T[],
  f: { tab: TrackTab; q: string; times: ReadonlySet<TimeStep>; liveOrigin?: boolean },
): ListView<T> {
  const searching = f.q.trim() !== ''
  const inTime = (t: T) => f.times.size === 0 || f.times.has(timeBucket(t.minutes))
  const inOrigin = (t: T) => !f.liveOrigin || t.origin === 'LIVE_RETIRED'
  const pool = tasks
    .filter(inTime)
    .filter(inOrigin)
    .filter((t) => !searching || matchesQuery({ id: t.id, title: t.title, summary: t.description?.[0] ?? null, category: null }, f.q))
  const counts: Record<TrackTab, number> = { dev: 0, biz: 0 }
  for (const t of pool) counts[t.type]++
  // 검색어가 있으면 탭과 상관없이 두 직군 전체에서 찾는다
  const rows = searching ? pool : pool.filter((t) => t.type === f.tab)
  return { rows, counts, searching }
}
