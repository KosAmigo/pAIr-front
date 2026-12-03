import type { TaskLanguage, TaskVariant } from '../api'

export const LANGUAGE_LABEL: Record<TaskLanguage, string> = { java: 'Java', python: 'Python', cpp: 'C++' }

/** 이어서 풀 응시: 기준 과제나 그 언어판으로 시작한 것 중 첫 번째 */
export function resumeOf(resume: Map<string, string>, task: { id: string; variants?: TaskVariant[] }): string | undefined {
  return [task.id, ...(task.variants ?? []).map((v) => v.id)].map((id) => resume.get(id)).find((a) => a != null)
}

/** 응시를 푼 언어: 백엔드가 준 language, 없으면 과제 code 접미사(-py, -cpp), 개발 과제인데 접미사가 없으면 Java. 비개발이면 null */
export function attemptLanguage(a: { taskId: string; taskType?: string; language?: TaskLanguage | null }): TaskLanguage | null {
  if (a.taskType === 'biz') return null
  if (a.language) return a.language
  if (/-py$/.test(a.taskId)) return 'python'
  if (/-cpp$/.test(a.taskId)) return 'cpp'
  return 'java'
}
