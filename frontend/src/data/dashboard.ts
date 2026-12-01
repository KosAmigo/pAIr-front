import { api, type ReportItem } from '../api'
import type { HabitCheck } from '../lib/habits'
import { groupByTask, type TaskGroup } from '../lib/reviewTree'
import { STATS, type StatKey } from './stats.ts'

export { STATS, type StatKey }

export type StatScores = Record<StatKey, number>

export type StatEntry = { id: string; taskId: string; date: string; task: string; scores: StatScores; /** 이 응시의 모든 체크 결과 (자주 깎이는 습관 집계용) */ checks: HabitCheck[] }

export const total = (s: StatScores) => STATS.reduce((n, st) => n + s[st.key], 0)

export function dayLabel(iso: string) {
  const d = new Date(iso)
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
}

export function toStatScores(items: ReportItem[]): StatScores {
  const s = Object.fromEntries(STATS.map((st) => [st.key, 0])) as StatScores
  for (const it of items) if (it.key in s) s[it.key as StatKey] = it.score
  return s
}

export const toHabitChecks = (items: ReportItem[]): HabitCheck[] =>
  items.flatMap((it) => it.checks.map((c) => ({ itemKey: it.key, code: c.code, label: c.label, deducted: c.deducted })))

 * 한 과제의 채점이 끝난 최근 응시(최대 limit 개) 항목 점수. 오래된 것부터, 마지막이 최근.
 * taskId 가 없거나 채점된 응시가 없는 과제면 가장 최근에 푼 과제를 고른다.
export async function loadStatHistory(
  taskId: string | null,
  limit = 6,
): Promise<{ entries: StatEntry[]; attempts: number; tasks: TaskGroup[]; taskId: string | null }> {
  const rows = await api.list()
  /** 채점된 응시가 있는 과제들 (최근에 푼 과제가 먼저) */
  const tasks = groupByTask(rows.filter((r) => r.status === 'DONE' && r.total != null && !r.legacyReport))
  const selected = tasks.find((t) => t.taskId === taskId) ?? tasks[0]
  const done = selected?.attempts.slice(-limit) ?? []
  const reports = await Promise.all(done.map((r) => api.report(r.id)))
  const entries: StatEntry[] = []
  done.forEach((r, i) => {
    const rep = reports[i].report
    if (!rep || (rep.version ?? 1) < 2) return
    entries.push({
      id: r.id,
      taskId: r.taskId,
      date: dayLabel(r.startedAt),
      task: r.taskTitle,
      scores: toStatScores(rep.items),
      checks: toHabitChecks(rep.items),
    })
  })
  return { entries, attempts: rows.filter((r) => r.taskId === selected?.taskId).length, tasks, taskId: selected?.taskId ?? null }
}
