import type { LiveExam } from '../proctor/liveExam.ts'
import type { TaskStatus } from '../proctor/api/proctorApi.ts'

export type LiveTab = { taskId: string; attemptId: string; submitted: boolean; current: boolean }

/** 과제 탭 목록. 서버 상태가 아직 없으면 입장할 때 저장한 응시 목록으로 그리고 제출 여부는 모른다(미제출) */
export function liveTabs(live: LiveExam, statuses: TaskStatus[] | undefined, sessionId: string): LiveTab[] {
  const list: TaskStatus[] = statuses?.length
    ? statuses
    : Object.entries(live.attempts).map(([taskId, attemptId]) => ({ taskId, attemptId, submitted: false }))
  return list
    .filter((t): t is TaskStatus & { attemptId: string } => !!t.attemptId)
    .map((t) => ({ taskId: t.taskId, attemptId: t.attemptId, submitted: t.submitted, current: t.attemptId === sessionId }))
}

/** 제출 뒤 이어서 풀 과제: 현재 과제 다음부터 한 바퀴 돌며 안 낸 첫 과제. 모두 냈으면 null */
export function nextUnsubmitted(tabs: LiveTab[]): LiveTab | null {
  const at = tabs.findIndex((t) => t.current)
  const ordered = [...tabs.slice(at + 1), ...tabs.slice(0, Math.max(at, 0))]
  return ordered.find((t) => !t.submitted && !t.current) ?? null
}
