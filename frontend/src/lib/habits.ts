export type HabitCheck = { itemKey: string; code: string; label: string; deducted: number }
export type HabitAttempt = { id: string; taskId: string; checks: HabitCheck[] }

export type Habit = {
  code: string
  label: string
  itemKey: string
  hits: number
  of: number
  sum: number
  latestAttemptId: string
  latestTaskId: string
}

export function topHabits(attempts: HabitAttempt[], limit = 3): Habit[] {
  const map = new Map<string, Habit>()
  for (const at of attempts) {
    const seen = new Set<string>()
    for (const c of at.checks) {
      if (!(c.deducted > 0)) continue
      const h = map.get(c.code)
      if (h) {
        if (!seen.has(c.code)) h.hits += 1
        h.sum = Math.round((h.sum + c.deducted) * 10) / 10
        h.latestAttemptId = at.id
        h.latestTaskId = at.taskId
        h.label = c.label
      } else {
        map.set(c.code, {
          code: c.code,
          label: c.label,
          itemKey: c.itemKey,
          hits: 1,
          of: attempts.length,
          sum: c.deducted,
          latestAttemptId: at.id,
          latestTaskId: at.taskId,
        })
      }
      seen.add(c.code)
    }
  }
  return [...map.values()].sort((x, y) => y.hits - x.hits || y.sum - x.sum || x.code.localeCompare(y.code)).slice(0, limit)
}
