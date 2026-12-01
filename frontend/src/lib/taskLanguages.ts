import type { TaskLanguage, TaskVariant } from '../api'

export const LANGUAGE_LABEL: Record<TaskLanguage, string> = { java: 'Java', python: 'Python', cpp: 'C++' }

/** 이어서 풀 응시: 기준 과제나 그 언어판으로 시작한 것 중 첫 번째 */
export function resumeOf(resume: Map<string, string>, task: { id: string; variants?: TaskVariant[] }): string | undefined {
  return [task.id, ...(task.variants ?? []).map((v) => v.id)].map((id) => resume.get(id)).find((a) => a != null)
}
