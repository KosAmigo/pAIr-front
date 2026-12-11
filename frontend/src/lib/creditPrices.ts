// 크레딧 안내 문구에 쓰는 값. 서버 pair.credit.* 설정과 같다(실제 차감은 서버가 하고, 화면 문구와 첨부 미리보기 계산에만 쓴다).
export const CREDIT_PRICES = {
  signup: 300,
  attemptStart: 100,
  aiQuestion: 5,
  attachment: 5,
  rollback: 100,
  reportAsk: 20,
} as const
