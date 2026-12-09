// 자가진단 과제 카드의 글: 티어 툴팁과 카드 접근성 이름. 화면 밖에서도 시험할 수 있게 순수 함수로 둔다.

/** 과제 티어 툴팁. tierLabel 은 한글 티어 이름(예 "골드"), 없으면 배치 전 */
export const taskTierTip = (tierLabel: string | null): string =>
  tierLabel ? `${tierLabel} 수준 과제: ${tierLabel} 응시자가 평균 50점쯤 받는 과제` : '배치 중: 첫 응시 5회부터 티어가 정해져요'

/** 카드 전체 버튼의 접근성 이름: 제목, 직군, 시간, 티어 */
export const taskCardLabel = (p: { title: string; track: string; minutes: number; tierLabel: string | null }): string =>
  `${p.title}, ${p.track}, ${p.minutes}분, ${p.tierLabel ? `${p.tierLabel} 수준 과제` : '티어 배치 중'}`
