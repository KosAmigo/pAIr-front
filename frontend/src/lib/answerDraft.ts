/** 아직 서버에 저장되지 않은 문항 답을 브라우저에 보관한다. 저장이 실패한 채 화면이 닫혀도 다시 열면 이어서 보낸다 */
import type { Answer } from '../data/questions.ts'

type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** 문항 id → 저장 안 된 답 */
export type AnswerDraft = Record<string, Answer>

const key = (attemptId: string) => `pair.answers.${attemptId}`

function isAnswer(v: unknown): v is Answer {
  if (typeof v !== 'object' || v === null) return false
  const o = v as Record<string, unknown>
  if (Array.isArray(o.choiceIds)) return o.choiceIds.every((x) => typeof x === 'number')
  return typeof o.text === 'string'
}

export function loadAnswerDraft(store: DraftStorage, attemptId: string): AnswerDraft {
  try {
    const parsed: unknown = JSON.parse(store.getItem(key(attemptId)) ?? '{}')
    if (typeof parsed !== 'object' || parsed === null) return {}
    return Object.fromEntries(Object.entries(parsed).filter(([, v]) => isAnswer(v))) as AnswerDraft
  } catch {
    return {}
  }
}

function write(store: DraftStorage, attemptId: string, draft: AnswerDraft): void {
  try {
    if (Object.keys(draft).length === 0) store.removeItem(key(attemptId))
    else store.setItem(key(attemptId), JSON.stringify(draft))
  } catch {
    // 보관은 보조 수단이다. 용량이 차거나 막혀 있어도 서버 저장은 그대로 된다
  }
}

/** 저장 안 된 답 하나를 보관한다 */
export function putAnswerDraft(store: DraftStorage, attemptId: string, questionId: number, answer: Answer): void {
  write(store, attemptId, { ...loadAnswerDraft(store, attemptId), [questionId]: answer })
}

/** 서버에 저장된 답은 사본에서 뺀다 */
export function dropAnswerDraft(store: DraftStorage, attemptId: string, questionId: number): void {
  const draft = loadAnswerDraft(store, attemptId)
  if (!(String(questionId) in draft)) return
  delete draft[questionId]
  write(store, attemptId, draft)
}

/** 제출이 끝나면 사본을 모두 지운다 */
export function clearAnswerDraft(store: DraftStorage, attemptId: string): void {
  write(store, attemptId, {})
}

export function sameAnswer(a: Answer | null | undefined, b: Answer | null | undefined): boolean {
  if (!a || !b) return !a && !b
  if ('choiceIds' in a && 'choiceIds' in b) {
    return (
      a.choiceIds.length === b.choiceIds.length &&
      [...a.choiceIds].sort((x, y) => x - y).join() === [...b.choiceIds].sort((x, y) => x - y).join()
    )
  }
  return 'text' in a && 'text' in b && a.text === b.text
}

/**
 * 서버에서 받은 문항에 사본을 얹는다. 사본은 저장 안 된 답만 담으므로, 서버 값과 다르면 사본이 더 새롭다.
 * 서버 값과 같거나 없는 문항의 사본은 `stale` 로 알려 지우게 한다.
 */
export function mergeAnswerDraft<Q extends { id: number; answer: Answer | null }>(
  questions: Q[],
  draft: AnswerDraft,
): { questions: Q[]; restored: { id: number; answer: Answer }[]; stale: number[] } {
  const restored: { id: number; answer: Answer }[] = []
  const stale: number[] = []
  const known = new Set(questions.map((q) => String(q.id)))
  for (const id of Object.keys(draft)) if (!known.has(id)) stale.push(Number(id))
  const merged = questions.map((q) => {
    const d = draft[q.id]
    if (!d) return q
    if (sameAnswer(d, q.answer)) {
      stale.push(q.id)
      return q
    }
    restored.push({ id: q.id, answer: d })
    return { ...q, answer: d }
  })
  return { questions: merged, restored, stale }
}
