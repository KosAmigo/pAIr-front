// 실전에서 은퇴해 자가진단으로 옮겨 온 과제의 출신(기출 과제) 표시. 화면 없이 테스트할 수 있게 순수 함수로 둔다.

export const LIVE_ORIGIN = 'LIVE_RETIRED'
export const LIVE_ORIGIN_LABEL = '기출 과제'
/** 마우스를 올리면 보일 말. 회사 이름 같은 건 담지 않는다 */
export const LIVE_ORIGIN_TIP = '기업 실전 시험에 출제됐던 과제예요'

/** 응시자 화면 배지를 달 과제인가. 모르는 값이나 없는 값은 아니다 */
export function isLiveOrigin(t: { origin?: string | null }): boolean {
  return t.origin === LIVE_ORIGIN
}

/** 관리자 과제 상세의 "기출: 실전 과제 X에서 옮김" 링크. 코드가 없으면 null(표시 없음) */
export function originLinkOf(t: { originTaskCode?: string | null }): { to: string; label: string } | null {
  const code = t.originTaskCode?.trim()
  return code ? { to: `/console/tasks/${encodeURIComponent(code)}`, label: `기출: 실전 과제 ${code}에서 옮김` } : null
}
