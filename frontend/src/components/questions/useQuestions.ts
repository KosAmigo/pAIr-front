import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ApiError } from '../../api'
import { clearAnswerDraft, dropAnswerDraft, loadAnswerDraft, mergeAnswerDraft, putAnswerDraft } from '../../lib/answerDraft'
import { answeredCount, createAnswerSaver, questionsApi, type Answer, type Question, type SaveState } from '../../data/questions'

export type QuestionLoad = 'loading' | 'ready' | 'error'

export function useQuestions(attemptId: string, readOnly: boolean, local?: Question[]) {
  const [questions, setQuestions] = useState<Question[]>([])
  const [load, setLoad] = useState<QuestionLoad>('loading')
  const [states, setStates] = useState<Record<number, { state: SaveState; error?: string }>>({})
  const [serverLocked, setServerLocked] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  // 미리보기(local)는 서버 없이 받은 문항을 그대로 쓴다. effect 가 아니라 렌더 중에 맞춘다(바뀔 때만).
  const [seenLocal, setSeenLocal] = useState<Question[] | undefined>(undefined)
  if (local !== seenLocal) {
    setSeenLocal(local)
    if (local) {
      setQuestions(local)
      setLoad('ready')
    }
  }

  const saver = useMemo(
    () =>
      createAnswerSaver({
        save: (id, answer) => questionsApi.save(attemptId, id, answer),
        onState: (id, state, error) => setStates((m) => ({ ...m, [id]: { state, error } })),
        onLocked: () => setServerLocked(true),
        onDirty: (id, answer) => putAnswerDraft(localStorage, attemptId, id, answer),
        onClean: (id) => dropAnswerDraft(localStorage, attemptId, id),
      }),
    [attemptId],
  )

  useEffect(() => {
    if (local) return
    let alive = true
    questionsApi
      .list(attemptId)
      .then((q) => {
        if (!alive) return
        // 저장 안 된 사본이 서버 값과 다르면 사본으로 채우고 서버로 다시 보낸다
        const merged = mergeAnswerDraft(q, loadAnswerDraft(localStorage, attemptId))
        for (const id of merged.stale) dropAnswerDraft(localStorage, attemptId, id)
        for (const r of merged.restored) saver.restore(r.id, r.answer)
        setQuestions([...merged.questions].sort((a, b) => a.seq - b.seq))
        setLoad('ready')
      })
      .catch((e: ApiError) => {
        if (!alive) return
        if (e.status === 404) {
          setQuestions([])
          setLoad('ready')
        } else setLoad('error')
      })
    return () => {
      alive = false
    }
  }, [attemptId, reloadKey, local, saver])

  useEffect(() => () => saver.dispose(), [saver])

  const setAnswer = useCallback((id: number, answer: Answer) => {
    setQuestions((qs) => qs.map((q) => (q.id === id ? { ...q, answer } : q)))
  }, [])

  const choose = useCallback(
    (id: number, choiceIds: number[]) => {
      setAnswer(id, { choiceIds })
      if (!local) saver.choose(id, choiceIds)
    },
    [saver, setAnswer, local],
  )
  const type = useCallback(
    (id: number, text: string) => {
      setAnswer(id, { text })
      if (!local) saver.type(id, text)
    },
    [saver, setAnswer, local],
  )

  return {
    questions,
    load,
    states,
    readOnly: readOnly || serverLocked,
    answered: answeredCount(questions),
    choose,
    type,
    retry: saver.retry,
    /** 기다리는 답과 실패한 답을 다시 보내고, 그래도 서버에 못 보낸 문항 수를 돌려준다 */
    flush: saver.flush,
    /** 제출이 끝나면 브라우저 사본을 지운다 */
    clearDraft: () => clearAnswerDraft(localStorage, attemptId),
    reload: () => {
      setLoad('loading')
      setReloadKey((k) => k + 1)
    },
  }
}

export type QuestionsState = ReturnType<typeof useQuestions>
