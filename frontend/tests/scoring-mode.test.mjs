import assert from 'node:assert/strict'
import test from 'node:test'
import { DEFAULT_SCORING_MODE, SCORING_MODES, scoringModeLabel, scoringModeOf } from '../src/pages/console/scoringMode.ts'

test('기본은 배치, 옛 서버(값 없음)도 배치로 본다', () => {
  assert.equal(DEFAULT_SCORING_MODE, 'BATCH')
  assert.equal(scoringModeOf(undefined), 'BATCH')
  assert.equal(scoringModeOf(null), 'BATCH')
  assert.equal(scoringModeOf('IMMEDIATE'), 'IMMEDIATE')
})

test('버튼 이름과 설명', () => {
  assert.equal(scoringModeLabel('BATCH'), '배치 (기본)')
  assert.equal(scoringModeLabel('IMMEDIATE'), '즉시')
  assert.deepEqual(
    SCORING_MODES.map((m) => m.hint),
    ['비용 절반, 결과는 최대 10분 늦게', '결과가 바로 나옴, 비용 정가'],
  )
})
