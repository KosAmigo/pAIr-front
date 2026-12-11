// 두 설계에 똑같이 흘려 넣는 가짜 신호. 시각은 시나리오 시작부터 ms.
import { PC_RULES } from '../../proctor/core/pcRules.ts'
import type { CamSpec } from './incidents.ts'

export const CAM_KINDS = ['no_face', 'head_turn', 'gaze_away'] as const
export type CamKind = (typeof CAM_KINDS)[number]

/** 지금 규칙과 같은 지속 시간을 써서 "판정 기준"은 같고 "다루는 방식"만 다르게 비교한다 */
export const CAM_SPECS: CamSpec[] = PC_RULES.filter((r) => (CAM_KINDS as readonly string[]).includes(r.kind)).map((r) => ({
  kind: r.kind,
  label: r.message,
  durationMs: r.durationMs,
}))

export const BROWSER_LABELS = {
  window_blur: '다른 창으로 이동했습니다',
  tab_hidden: '다른 탭으로 이동했습니다',
  paste: '외부에서 붙여 넣었습니다',
} as const
export type BrowserKind = keyof typeof BROWSER_LABELS

export type ScenarioItem = { at: number; cam: CamKind; on: boolean; note?: string } | { at: number; browser: BrowserKind; note?: string }

export const SCENARIO: ScenarioItem[] = [
  { at: 5000, cam: 'head_turn', on: true, note: '옆을 1.2초 흘끗 봄 (기준 1.5초 미만)' },
  { at: 6200, cam: 'head_turn', on: false },
  { at: 10000, cam: 'no_face', on: true, note: '12초 자리 비움' },
  { at: 14000, browser: 'window_blur', note: '자리 비운 사이 창 이동' },
  { at: 14500, browser: 'tab_hidden' },
  { at: 22000, cam: 'no_face', on: false },
  { at: 28000, cam: 'gaze_away', on: true, note: '12초 동안 화면 밖 응시' },
  { at: 40000, cam: 'gaze_away', on: false },
  { at: 45000, browser: 'paste', note: '외부 붙여넣기' },
]
export const SCENARIO_END_MS = 50000
