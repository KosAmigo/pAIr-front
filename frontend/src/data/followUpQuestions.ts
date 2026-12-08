import { api, type Attempt, type FollowUpMeta } from '../api'
import { freshOnMount, queryKeys } from './queryKeys'

/** 질문 생성을 기다리는 최대 시간. 서버 제한(8초)보다 조금 길게 잡고, 넘으면 고정 질문으로 보여 준다 */
export const FOLLOW_UP_WAIT_MS = 12_000
const POLL_MS = 1_500

export const followUpQuestionsQuery = (attemptId: string) => ({
  queryKey: queryKeys.followUpQuestions(attemptId),
  queryFn: () => api.attempt(attemptId),
  ...freshOnMount,
})

/** 서버가 아직 질문을 만드는 중인가 */
export const isGenerating = (a: Attempt | undefined) => a?.followUpGenerating === true

/** 질문과 같은 순서의 meta. 개수가 안 맞거나 생성에 실패한 칸이면 meta 없이(null) 보여 준다 */
export function pickFollowUps(a: Attempt | undefined, fixed: string[]): { questions: string[]; meta: (FollowUpMeta | null)[] } {
  const own = a?.followUpQuestions
  const questions = own && own.length > 0 ? own : fixed
  const raw = own && own.length > 0 ? (a?.followUpMeta ?? []) : []
  return {
    questions,
    meta: questions.map((_, i) => {
      const m = raw[i]
      return m && m.generated ? m : null
    }),
  }
}

export { POLL_MS }
