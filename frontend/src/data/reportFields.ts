// 리포트 응답에서 읽는 칸 이름과 코드 규칙을 한곳에 모아 둔다.
// 백엔드가 응답 필드를 정하면 여기만 바꾼다. 화면과 계산 함수는 이 파일의 이름만 쓴다.
import type { Report } from '../api.ts'

/** 가정 1: 리포트 최상위 scheme 이 'additive' 이면 가산식. 칸이 없으면 체크 상태(AWARDED 등)로 알아낸다 */
export const SCHEME_FIELD = 'scheme'
export const ADDITIVE_SCHEME = 'additive'
/** 가산식에서만 나오는 체크 상태 */
export const ADDITIVE_ONLY_STATUS = ['AWARDED', 'NOT_SHOWN', 'PARTIAL']

/** 가정 2: 체크 코드 규칙(AdditiveRubricService 와 같음). 결과 R, 큰 감점 S로 시작, 결과 때문에 줄인 점수 G로 시작 */
export const RESULT_CODE = 'R'
export const isPenaltyCode = (code: string) => /^S\d*$/.test(code)
export const isScaleCode = (code: string) => /^G[a-z]$/.test(code)

/** 가정 3: 결과 R 이 과정 점수에 곱하는 비율 g = 0.5 + 0.5 x R (채점 설계 문서) */
export const gOf = (r: number) => 0.5 + 0.5 * Math.max(0, Math.min(1, r))

/** 가정 4: 숨은 사례 설명. 백엔드가 주면 쓰고 없으면 "n개 중 m개 통과" 요약만 */
export const HIDDEN_NOTE_FIELD = 'hiddenTestsNote'

/** 가정 5: 근거 문자열 모양. '#T3'은 대화 턴, '후속 Q2'는 후속 답, 파일명은 확장자가 있는 이름 */
export const TURN_EVIDENCE = /^#T(\d+)$/
export const FOLLOWUP_EVIDENCE = /^후속\s*Q(\d+)$/
export const FILE_EVIDENCE = /^[^\s:]*[^\s/:]\.[A-Za-z0-9]{1,8}$/

export type ReportLike = Pick<Report, 'items'> & { scheme?: string | null }

export function readScheme(r: ReportLike): string | null {
  const v = (r as Record<string, unknown>)[SCHEME_FIELD]
  return typeof v === 'string' ? v : null
}

export function readHiddenNote(r: object): string | null {
  const v = (r as Record<string, unknown>)[HIDDEN_NOTE_FIELD]
  return typeof v === 'string' && v.trim() ? v.trim() : null
}
