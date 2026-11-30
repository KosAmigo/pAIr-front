// 만드는 중인 과제 목록 카드와 오른쪽 상세 머리가 같이 쓰는 칩 색.
// cx 는 단순 이어붙이기라 CHIP 에 색을 넣지 않는다(색 클래스가 겹치면 CSS 순서에 따라 이긴다).
export const CHIP = 'inline-flex h-5 shrink-0 items-center gap-1 rounded-md px-1.5 text-[11px] leading-none font-bold'
/** 색이 따로 없는 칩(마감 시각, 색 표가 없는 분)의 중립 색 */
export const CHIP_NEUTRAL = 'bg-text/5 text-text-muted'
/** 분 칩 색(직군 파랑·청록과 안 겹치게): 20 분홍, 40 주황, 60 보라. 글자색은 칩 바탕 위에서 4.5:1 이상 */
export const MIN_CHIP: Record<number, string> = {
  20: 'bg-[#fce7f3] text-[#9d174d]',
  40: 'bg-[#ffedd5] text-[#9a3412]',
  60: 'bg-[#ede9fe] text-[#5b21b6]',
}
/** 방식 칩 색: 절약(예약 묶음) 초록, 즉시 노랑 */
export const MODE_CHIP = { BATCH: 'bg-[#dcfce7] text-[#166534]', LIVE: 'bg-[#fef9c3] text-[#854d0e]' }
