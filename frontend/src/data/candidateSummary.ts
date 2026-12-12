// 실전 응시자 제출 완료 화면의 결과 요약(강점). GET /api/attempts/{id}/summary 를 읽는다.
// 200 이면 보여 주고, 409(채점 전)이면 잠깐 뒤 다시 읽고, 403 과 그 밖의 오류는 칸을 숨긴다.

export type SummaryRow = { competency: string; strength: string }
export type SummaryResult = { state: 'ready'; rows: SummaryRow[] } | { state: 'pending' } | { state: 'hidden' }

export const SUMMARY_POLL_MS = 5000
/** 채점 전(409)이면 이 횟수까지만 다시 읽는다(약 5분). 그 뒤에는 안내만 남기고 멈춘다 */
export const SUMMARY_MAX_POLLS = 60

/** 오류의 HTTP 상태를 화면 상태로 바꾼다 */
export function summaryFromError(status: number | undefined): SummaryResult {
  return status === 409 ? { state: 'pending' } : { state: 'hidden' }
}

export function summaryPollInterval(q: { state: { data?: SummaryResult; dataUpdateCount: number } }): number | false {
  return q.state.data?.state === 'pending' && q.state.dataUpdateCount < SUMMARY_MAX_POLLS ? SUMMARY_POLL_MS : false
}
