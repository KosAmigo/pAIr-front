import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import type { AttemptView, FollowUpMeta } from '../../api'
import { FOLLOW_UP_WAIT_MS, followUpQuestionsQuery, isGenerating, pickFollowUps, POLL_MS } from '../../data/followUpQuestions'

/**
 * 후속 질문 단계의 질문 목록. 응시별 질문(followUpQuestions)이 있으면 그것을, 없으면 과제 고정 질문을 쓴다.
 * 서버가 질문을 만드는 중이면(followUpGenerating) 짧게 다시 읽고, 응답이 늦는 방식이어도 첫 응답이 올 때까지 loading 이다.
 * 12초가 지나도 안 오면 기다림을 끝내고 고정 질문으로 넘어간다(오류가 나도 같다).
 */
export function useFollowUpQuestions(sessionId: string, active: boolean, view: AttemptView | null, preview: boolean) {
  const query = useQuery({
    ...followUpQuestionsQuery(sessionId),
    enabled: active && !preview,
    refetchInterval: (q) => (isGenerating(q.state.data?.attempt) ? POLL_MS : false),
  })
  const [gaveUp, setGaveUp] = useState(false)
  const waiting = active && !preview && !gaveUp && !query.isError && (query.data ? isGenerating(query.data.attempt) : true)

  useEffect(() => {
    if (!waiting) return
    const t = setTimeout(() => setGaveUp(true), FOLLOW_UP_WAIT_MS)
    return () => clearTimeout(t)
  }, [waiting])

  const fixed = view?.task.followUps ?? []
  const source = query.data?.attempt ?? view?.attempt
  const { questions, meta } = pickFollowUps(source, fixed)
  // 기다리는 동안은 질문이 바뀔 수 있으므로 고정 질문을 먼저 보이지 않는다
  return { loading: waiting, questions: waiting ? [] : questions, meta: waiting ? ([] as (FollowUpMeta | null)[]) : meta }
}
