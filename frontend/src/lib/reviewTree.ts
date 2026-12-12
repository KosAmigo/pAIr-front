import type { AttemptSummary, TaskType, TreeNode } from '../api.ts'
import { layoutTree, type TreeRow } from './replayTree.ts'

export type TaskGroup = {
  taskId: string
  title: string
  type: TaskType
  attempts: AttemptSummary[]
  count: number
  best: number | null
  scores: number[]
  newestId: string
  newestScoredId: string | null
  latestAt: string
}

export const SPARK_MAX = 6

const isScored = (a: AttemptSummary) => a.status === 'DONE' && a.total != null

export function groupByTask(list: AttemptSummary[]): TaskGroup[] {
  const map = new Map<string, AttemptSummary[]>()
  for (const a of list) map.set(a.taskId, [...(map.get(a.taskId) ?? []), a])
  const groups: TaskGroup[] = []
  for (const [taskId, items] of map) {
    const attempts = [...items].sort((x, y) => x.startedAt.localeCompare(y.startedAt))
    const scored = attempts.filter(isScored)
    const newest = attempts[attempts.length - 1]
    groups.push({
      taskId,
      title: newest.taskTitle,
      type: newest.taskType,
      attempts,
      count: attempts.length,
      best: scored.length ? Math.max(...scored.map((a) => a.total as number)) : null,
      scores: scored.slice(-SPARK_MAX).map((a) => a.total as number),
      newestId: newest.id,
      newestScoredId: scored.length ? scored[scored.length - 1].id : null,
      latestAt: newest.startedAt,
    })
  }
  return groups.sort((x, y) => y.latestAt.localeCompare(x.latestAt))
}

export type TreeLane = TreeRow & {
  lane: number
  /** 이 갈래 선이 시작하는 턴. 뿌리는 1, 갈라진 갈래는 갈라진 턴(부모 선의 그 턴 점에서 갈라져 한 칸 뒤에 자기 줄에 닿는다) */
  startTurn: number
  parentLane: number | null
  /** 부모 대비 점수 변화. 둘 중 하나라도 채점 전이면 null */
  delta: number | null
  name: string
  root: number
}

export type TreeLayout = {
  lanes: TreeLane[]
  lastFork: number
}

export function layoutLanes(nodes: TreeNode[]): TreeLayout {
  const rows = layoutTree(nodes)
  const lanes: TreeLane[] = []
  const laneOf = new Map<string, number>()
  const rootIds = new Map<string, number>()
  rows.forEach((r, i) => {
    laneOf.set(r.attemptId, i)
    const rootId = r.path[0].attemptId
    if (!rootIds.has(rootId)) rootIds.set(rootId, rootIds.size)
  })
  const byId = new Map(rows.map((r) => [r.attemptId, r]))
  rows.forEach((r, i) => {
    const parent = r.parentAttemptId ? byId.get(r.parentAttemptId) : undefined
    lanes.push({
      ...r,
      lane: i,
      startTurn: r.parentAttemptId ? (r.forkedAtTurn ?? 1) : 1,
      parentLane: parent ? (laneOf.get(parent.attemptId) ?? null) : null,
      delta: r.score && parent?.score ? r.score.total - parent.score.total : null,
      name: r.parentAttemptId ? `갈래 ${r.branch}` : '처음 풀이',
      root: rootIds.get(r.path[0].attemptId) ?? 0,
    })
  })
  return { lanes, lastFork: Math.max(1, ...lanes.map((l) => l.startTurn)) }
}

export function ancestorIds(lanes: TreeLane[], id: string): string[] {
  const byId = new Map(lanes.map((l) => [l.attemptId, l]))
  const out: string[] = []
  for (let l = byId.get(id); l; l = l.parentAttemptId ? byId.get(l.parentAttemptId) : undefined) out.unshift(l.attemptId)
  return out
}

export function commonAncestor(lanes: TreeLane[], a: string, b: string): string | null {
  const pa = ancestorIds(lanes, a)
  const inA = new Set(pa)
  const pb = ancestorIds(lanes, b)
  for (let i = pb.length - 1; i >= 0; i--) if (inA.has(pb[i])) return pb[i]
  return null
}

export function routeIds(lanes: TreeLane[], a: string, b: string): Set<string> {
  const common = commonAncestor(lanes, a, b)
  const skip = new Set(common ? ancestorIds(lanes, common) : [])
  return new Set([...ancestorIds(lanes, a), ...ancestorIds(lanes, b)].filter((id) => !skip.has(id)))
}

export function divergeTurn(lanes: TreeLane[], a: string, b: string): number | null {
  const common = commonAncestor(lanes, a, b)
  if (!common) return null
  const byId = new Map(lanes.map((l) => [l.attemptId, l]))
  const turns: number[] = []
  for (const id of [a, b]) {
    const path = ancestorIds(lanes, id)
    const next = path[path.indexOf(common) + 1]
    const lane = next ? byId.get(next) : undefined
    if (lane) turns.push(lane.startTurn)
  }
  return turns.length ? Math.min(...turns) : null
}

/**
 * 처음 보여 줄 A·B. B 는 채점된 응시 중 가장 최근 것, A 는 B 의 부모(채점 전이면 그다음으로 최근 채점 응시).
 * 채점된 응시가 하나뿐이면 A 만 채운다. 하나도 없으면 둘 다 null.
 */
export function pickDefaults(lanes: TreeLane[]): { a: string | null; b: string | null } {
  const scored = lanes.filter((l) => l.score).sort((x, y) => y.startedAt.localeCompare(x.startedAt))
  if (scored.length === 0) return { a: null, b: null }
  if (scored.length === 1) return { a: scored[0].attemptId, b: null }
  const b = scored[0]
  const parent = b.parentAttemptId ? scored.find((l) => l.attemptId === b.parentAttemptId) : undefined
  const a = parent ?? scored[1]
  return { a: a.attemptId, b: b.attemptId }
}

export function assignSlot(
  sel: { a: string | null; b: string | null },
  slot: 'a' | 'b',
  id: string,
): { sel: { a: string | null; b: string | null }; slot: 'a' | 'b' } {
  const other = slot === 'a' ? sel.b : sel.a
  if (other === id) return { sel, slot }
  return { sel: { ...sel, [slot]: id }, slot: slot === 'a' ? 'b' : 'a' }
}

/**
 * 주소의 a·b 를 실제로 고를 수 있는 응시(채점된 갈래)와 맞춘다.
 * 둘 다 맞으면 그대로. 하나만 맞으면 나머지를 기본 규칙으로 채우고(B 가 있으면 A = 부모 또는 그다음 최근, A 만 있으면 B = 가장 최근 다른 응시), 둘 다 아니면 pickDefaults.
 */
export function resolveSelection(lanes: TreeLane[], qa: string | null, qb: string | null): { a: string | null; b: string | null } {
  const scored = lanes.filter((l) => l.score).sort((x, y) => y.startedAt.localeCompare(x.startedAt))
  const ok = (id: string | null) => (id && scored.some((l) => l.attemptId === id) ? id : null)
  const a0 = ok(qa)
  const b0 = ok(qb)
  if (a0 && b0 && a0 !== b0) return { a: a0, b: b0 }
  if (b0) {
    const others = scored.filter((l) => l.attemptId !== b0)
    if (others.length === 0) return { a: b0, b: null }
    const parentId = lanes.find((l) => l.attemptId === b0)?.parentAttemptId
    return { a: others.find((l) => l.attemptId === parentId)?.attemptId ?? others[0].attemptId, b: b0 }
  }
  if (a0) {
    const other = scored.find((l) => l.attemptId !== a0)
    return { a: a0, b: other?.attemptId ?? null }
  }
  return pickDefaults(lanes)
}
