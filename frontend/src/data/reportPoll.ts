// 리포트를 다시 읽는 간격 규칙(순수 함수라 단위 테스트가 쉽다)
export const REPORT_POLL_MS = 2000
/** 채점이 이만큼 읽고도 안 끝나면(약 10분) 간격을 늘리고 화면에 '지연 중'을 보여 준다 */
export const REPORT_SLOW_AFTER = 300
export const REPORT_SLOW_POLL_MS = 15000
/** ERROR 도 원래 작업자가 나중에 DONE 으로 덮을 수 있어, 몇 분간은 느리게 다시 읽는다 */
export const REPORT_ERROR_POLL_MS = 30000
export const REPORT_ERROR_POLL_COUNT = 10

export type ReportPollState = { state: { data?: { status: string }; dataUpdateCount: number } }

export function reportPollInterval(q: ReportPollState, poll = true): number | false {
  if (!poll) return false
  const status = q.state.data?.status
  if (status === 'SCORING') return q.state.dataUpdateCount > REPORT_SLOW_AFTER ? REPORT_SLOW_POLL_MS : REPORT_POLL_MS
  if (status === 'ERROR') return q.state.dataUpdateCount < REPORT_ERROR_POLL_COUNT ? REPORT_ERROR_POLL_MS : false
  return false
}
