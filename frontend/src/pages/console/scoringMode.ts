/** 실전 시험 회차의 채점 방식. 백엔드 ExamSession.ScoringMode 와 같은 값 */
export type ScoringMode = 'BATCH' | 'IMMEDIATE'

export const DEFAULT_SCORING_MODE: ScoringMode = 'BATCH'

export const SCORING_MODES: readonly { value: ScoringMode; label: string; hint: string }[] = [
  { value: 'BATCH', label: '배치 (기본)', hint: '비용 절반, 결과는 최대 10분 늦게' },
  { value: 'IMMEDIATE', label: '즉시', hint: '결과가 바로 나옴, 비용 정가' },
]

/** 옛 서버는 값을 보내지 않는다 → 기본(배치) */
export function scoringModeOf(value: string | null | undefined): ScoringMode {
  return value === 'IMMEDIATE' ? 'IMMEDIATE' : DEFAULT_SCORING_MODE
}

export function scoringModeLabel(value: string | null | undefined): string {
  const m = scoringModeOf(value)
  return SCORING_MODES.find((x) => x.value === m)!.label
}
