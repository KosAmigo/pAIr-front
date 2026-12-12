/** 후속 질문 답을 브라우저에 보관한다. 새로고침하거나 종료 시각에 전송이 못 가도 쓴 답이 사라지지 않게 한다 */
type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const key = (attemptId: string) => `pair.followups.${attemptId}`

/** 답이 하나라도 있으면 보관하고, 모두 비어 있으면 지운다. 용량이 차거나 막혀 있으면 조용히 건너뛴다 */
export function saveFollowUpDraft(store: DraftStorage, attemptId: string, answers: string[]): void {
  try {
    if (answers.every((a) => a.trim() === '')) store.removeItem(key(attemptId))
    else store.setItem(key(attemptId), JSON.stringify(answers))
  } catch {
    // 보관은 보조 수단이다. 실패해도 입력과 전송은 그대로 된다
  }
}

/** 보관된 답. 없거나 모양이 다르면 null */
export function loadFollowUpDraft(store: DraftStorage, attemptId: string): string[] | null {
  try {
    const parsed: unknown = JSON.parse(store.getItem(key(attemptId)) ?? 'null')
    if (!Array.isArray(parsed) || !parsed.every((a) => typeof a === 'string')) return null
    return parsed as string[]
  } catch {
    return null
  }
}

export function clearFollowUpDraft(store: DraftStorage, attemptId: string): void {
  try {
    store.removeItem(key(attemptId))
  } catch {
    // 위와 같다
  }
}

/** 보관본을 질문 개수에 맞춰 쓴다. 개수가 다르면(질문이 다시 만들어짐) 버리고 빈 답으로 시작한다 */
export function followUpAnswersFor(draft: string[] | null, questionCount: number): string[] {
  return draft && draft.length === questionCount ? draft : Array.from({ length: questionCount }, () => '')
}
