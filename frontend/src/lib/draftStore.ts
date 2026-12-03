/** 저장 안 된 파일 내용을 브라우저에 보관한다. 서버 저장이 실패한 채 화면이 닫혀도 다시 열면 이어 쓰게 한다 */
type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const key = (attemptId: string) => `pair.draft.${attemptId}`

/** 저장 안 된 파일(경로 → 내용)을 보관한다. 비어 있으면 지운다. 용량이 차거나 막혀 있으면 조용히 건너뛴다 */
export function saveDraft(store: DraftStorage, attemptId: string, files: Record<string, string>): void {
  try {
    if (Object.keys(files).length === 0) store.removeItem(key(attemptId))
    else store.setItem(key(attemptId), JSON.stringify(files))
  } catch {
    // 보관은 보조 수단이다. 실패해도 편집과 서버 저장은 그대로 된다
  }
}

export function loadDraft(store: DraftStorage, attemptId: string): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(store.getItem(key(attemptId)) ?? '{}')
    if (typeof parsed !== 'object' || parsed === null) return {}
    return Object.fromEntries(Object.entries(parsed).filter(([, v]) => typeof v === 'string')) as Record<string, string>
  } catch {
    return {}
  }
}

export function clearDraft(store: DraftStorage, attemptId: string): void {
  saveDraft(store, attemptId, {})
}
