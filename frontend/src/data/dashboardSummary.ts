import type { AttemptSummary, TaskLanguage } from '../api'
import { STATS, type StatKey } from './stats.ts'
import { baseTaskId, codeVariantLanguage } from './taskBoard.ts'

/** 추이 선에 그리는 최근 응시 수 */
export const TREND_MAX = 10

/** 채점이 끝나 점수가 있는 응시. 감점식과 가산식 모두 총점이 100점 만점이라 같이 평균 낼 수 있다 */
export const isScored = (a: AttemptSummary): boolean => a.status === 'DONE' && a.total != null && !a.legacyReport

/** 푼 언어(개발 과제만): 응시에 적힌 언어, 없으면 code 접미사 */
export const attemptLanguage = (a: AttemptSummary): TaskLanguage | null => a.language ?? codeVariantLanguage(a.taskId)

export type TrendPoint = { id: string; taskId: string; title: string; startedAt: string; total: number }
export type CompetencyAvg = { key: StatKey; name: string; color: string; desc: string; avg: number }
export type TaskRow = {
  taskId: string
  title: string
  count: number
  scoredCount: number
  avg: number | null
  latestAt: string
  languages: TaskLanguage[]
}

export type DashboardSummary = {
  /** 풀이를 마치고 낸 응시(풀이 중 제외). 언어판도 응시 하나로 센다 */
  attemptCount: number
  scoredCount: number
  /** 언어판을 기준 과제로 묶은 과제 수 */
  taskCount: number
  avgTotal: number | null
  latestTotal: number | null
  /** 최근 점수가 전체 평균보다 얼마나 높은가 */
  vsAverage: number | null
  trend: TrendPoint[]
  /** 역량별 평균을 100점 만점으로 환산한 값(역량 배점이 달라 비교하려면 같은 척도가 필요하다) */
  competencies: CompetencyAvg[]
  strongest: CompetencyAvg | null
  weakest: CompetencyAvg | null
  tasks: TaskRow[]
  recent: AttemptSummary[]
}

const round1 = (n: number) => Math.round(n * 10) / 10
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length

/** 응시 목록에서 과제별 줄(언어판은 기준 과제 하나로). 최근에 푼 과제가 먼저 */
export function taskRows(rows: AttemptSummary[]): TaskRow[] {
  const byBase = new Map<string, AttemptSummary[]>()
  for (const r of rows) {
    const id = baseTaskId(r.taskId)
    byBase.set(id, [...(byBase.get(id) ?? []), r])
  }
  const out: TaskRow[] = []
  for (const [taskId, list] of byBase) {
    const newest = list.reduce((a, b) => (b.startedAt > a.startedAt ? b : a), list[0])
    const scored = list.filter(isScored)
    const langs = new Set<TaskLanguage>()
    for (const a of list) {
      const l = attemptLanguage(a)
      if (l) langs.add(l)
    }
    out.push({
      taskId,
      title: newest.taskTitle,
      count: list.length,
      scoredCount: scored.length,
      avg: scored.length ? round1(mean(scored.map((a) => a.total as number))) : null,
      latestAt: newest.startedAt,
      languages: [...langs],
    })
  }
  return out.sort((x, y) => y.latestAt.localeCompare(x.latestAt))
}

/** 내 응시 전체(taskFilter 가 있으면 그 기준 과제만)의 요약. 서버 응답 한 번으로 계산한다 */
export function summarize(all: AttemptSummary[], taskFilter: string | null = null): DashboardSummary {
  const submitted = all.filter((a) => a.status !== 'SOLVING' && !a.empty)
  const rows = taskFilter ? submitted.filter((a) => baseTaskId(a.taskId) === taskFilter) : submitted
  const scored = rows.filter(isScored).sort((a, b) => a.startedAt.localeCompare(b.startedAt))
  const totals = scored.map((a) => a.total as number)

  const competencies: CompetencyAvg[] = []
  for (const st of STATS) {
    const vals = scored.map((a) => a[st.key]).filter((v): v is number => typeof v === 'number')
    if (vals.length)
      competencies.push({ key: st.key, name: st.name, color: st.color, desc: st.desc, avg: round1((mean(vals) / st.max) * 100) })
  }
  const byAvg = [...competencies].sort((a, b) => b.avg - a.avg)
  const avgTotal = totals.length ? round1(mean(totals)) : null
  const latestTotal = totals.length ? totals[totals.length - 1] : null

  return {
    attemptCount: rows.length,
    scoredCount: scored.length,
    taskCount: new Set(rows.map((a) => baseTaskId(a.taskId))).size,
    avgTotal,
    latestTotal,
    vsAverage: avgTotal != null && latestTotal != null && scored.length > 1 ? round1(latestTotal - avgTotal) : null,
    trend: scored
      .slice(-TREND_MAX)
      .map((a) => ({ id: a.id, taskId: a.taskId, title: a.taskTitle, startedAt: a.startedAt, total: a.total as number })),
    competencies,
    strongest: byAvg[0] ?? null,
    // 모든 역량이 같은 점수면 따로 기를 역량이 없다
    weakest: byAvg.length > 1 && byAvg[byAvg.length - 1].avg < byAvg[0].avg ? byAvg[byAvg.length - 1] : null,
    tasks: taskRows(rows),
    recent: [...rows].sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
  }
}

export function dayLabel(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
}
