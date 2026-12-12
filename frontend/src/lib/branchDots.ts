import type { Checkpoint } from '../api.ts'

// 복기 갈래 트리(가로축 = 대화 턴)의 칸 계산과, 갈래 선 위에 찍을 질문 시점 점.

export const BASE_GAP = 72
const MAX_PLAIN_COLS = 12
const MIN_GAP = 44

/** 가로 칸 수: 마지막으로 갈라진 턴 뒤 두 칸, 가장 늦은 질문 시점 뒤 한 칸, 최소 6칸 */
export function stageCols(lastFork: number, maxCheckpointTurn: number): number {
  return Math.max(6, lastFork + 2, maxCheckpointTurn + 1)
}

/** 칸 사이 간격: 12칸까지는 그대로, 넘으면 줄이되 44 아래로는 줄이지 않는다(그래프가 넓어지면 가로로 스크롤) */
export function stageGap(cols: number): number {
  return cols > MAX_PLAIN_COLS ? Math.max(MIN_GAP, Math.round((BASE_GAP * MAX_PLAIN_COLS) / cols)) : BASE_GAP
}

/** 간격이 좁으면 턴 이름을 한 칸 건너 하나씩만 쓴다 (질문 턴은 홀수라 T01, T03, … 이 남는다) */
export function labelEvery(gap: number): number {
  return gap < 56 ? 2 : 1
}

/**
 * 갈래 선 위에 점을 찍을 체크포인트. 갈래가 직접 한 질문(시작 턴 이후)만, 턴 순으로.
 * 갈라져 나온 갈래는 앞 대화를 복사해 갔을 뿐 그 질문을 이 갈래에서 한 것이 아니다.
 */
export function laneDots(startTurn: number, checkpoints: Checkpoint[]): Checkpoint[] {
  return checkpoints.filter((c) => c.turnNo >= startTurn).sort((a, b) => a.turnNo - b.turnNo)
}

/** 모든 갈래의 체크포인트 중 가장 늦은 턴 */
export function maxCheckpointTurn(byLane: Record<string, Checkpoint[]>): number {
  return Math.max(0, ...Object.values(byLane).flatMap((list) => list.map((c) => c.turnNo)))
}

/** 갈라지는 칸: 사용자가 누르는 부모 체크포인트 점의 칸(= 시작 턴). 1보다 작으면 1 */
export function forkColumn(startTurn: number): number {
  return Math.max(startTurn, 1)
}

/**
 * 점을 놓을 가로 칸(턴 번호). 갈라져 나온 갈래의 선은 갈라지는 칸에서 부모 선 위에 있다가 한 칸 뒤에 자기 줄에 닿는다.
 * 그 앞의 점이 선 밖에 뜨지 않게 자기 줄에 닿는 칸(갈라지는 칸 + 1) 이후로 붙인다. 뿌리 갈래(부모 없음)는 그대로 둔다.
 */
export function dotColumn(startTurn: number, hasParent: boolean, turnNo: number): number {
  return hasParent ? Math.max(turnNo, forkColumn(startTurn) + 1) : turnNo
}
