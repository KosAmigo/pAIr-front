/** 쪽수 표시 한 칸: 쪽 번호(1부터) 또는 생략 자리 */
export type PageItem = number | 'gap'

/** 쪽이 이보다 많으면 가운데를 줄인다. 칸 수가 늘 이 값이라 쪽을 넘겨도 버튼 위치가 그대로다 */
const MAX_SLOTS = 7
/** 앞·뒤 끝에서 이만큼 안쪽까지는 끝 쪽 번호를 이어서 보여 준다 */
const EDGE = 4

/**
 * 쪽수 표시에 넣을 칸 목록. page 는 서버와 같이 0부터, 돌려주는 번호는 화면용 1부터다.
 * 예) 20쪽 중 10쪽 → [1, 'gap', 9, 10, 11, 'gap', 20]
 */
export function pageItems(page: number, totalPages: number): PageItem[] {
  const total = Math.max(0, Math.floor(totalPages))
  if (total <= MAX_SLOTS) return range(1, total)
  const current = Math.min(Math.max(page, 0), total - 1) + 1
  if (current <= EDGE) return [...range(1, EDGE + 1), 'gap', total]
  if (current > total - EDGE) return [1, 'gap', ...range(total - EDGE, total)]
  return [1, 'gap', current - 1, current, current + 1, 'gap', total]
}

function range(from: number, to: number): number[] {
  return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i)
}
