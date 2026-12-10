import assert from 'node:assert/strict'
import { test } from 'node:test'
import { evidenceKind, hiddenSummary, isAdditiveReport, itemNote, itemView, resultView } from '../src/data/additiveReport.ts'

const check = (code, status, points, deducted, extra = {}) => ({
  code,
  label: `체크 ${code}`,
  method: 'JUDGE',
  points,
  deducted,
  status,
  evidence: [],
  reason: null,
  ...extra,
})

test('isAdditiveReport: scheme 이 있으면 그것을, 없으면 가산식 상태로 알아낸다', () => {
  assert.equal(isAdditiveReport({ scheme: 'additive', items: [] }), true)
  assert.equal(isAdditiveReport({ scheme: 'deduct', items: [{ checks: [check('A1', 'AWARDED', 4, 0)] }] }), false)
  assert.equal(isAdditiveReport({ items: [{ checks: [check('A1', 'NOT_SHOWN', 4, 4)] }] }), true)
  assert.equal(isAdditiveReport({ items: [{ checks: [check('A1', 'DEDUCTED', 4, 4)] }] }), false)
})

test('itemView: 받은 점수는 배점에서 못 받은 점수를 뺀다. S 는 큰 감점, G 는 결과 반영으로 줄어든 점수', () => {
  const v = itemView({
    key: 'usage',
    name: 'AI 활용력',
    max: 20,
    score: 10,
    checks: [
      check('A1', 'AWARDED', 4, 0),
      check('A2', 'SPLIT', 4, 2),
      check('A3', 'NOT_SHOWN', 4, 4),
      check('A4', 'NO_EVIDENCE', 3, 3),
      check('A5', 'SKIPPED', 3, 3),
      check('S1', 'DEDUCTED', 3, 3),
      check('S3', 'PASSED', 2, 0),
      check('Gu', 'DEDUCTED', 0, 2),
    ],
  })
  assert.deepEqual(
    v.gains.map((g) => [g.code, g.got, g.statusText]),
    [
      ['A1', 4, '보임'],
      ['A2', 2, '판정 엇갈림, 부분 점수'],
      ['A3', 0, '안 보임'],
      ['A4', 0, '근거 없음'],
      ['A5', 0, '해당 없음'],
    ],
  )
  assert.equal(v.gotRaw, 6)
  assert.equal(v.scaledLoss, 2)
  assert.deepEqual(
    v.penalties.map((p) => [p.code, p.hit, p.cut]),
    [
      ['S1', true, 3],
      ['S3', false, 0],
    ],
  )
  assert.match(itemNote(v), /보여 준 것 2\/5개.*결과 반영으로 -2점.*큰 감점 1건/)
})

test('resultView: R 점수 비율로 g 를 계산하고 한 줄로 설명한다', () => {
  const items = [{ key: 'delivery', checks: [check('R', 'PARTIAL', 30, 12)] }]
  const r = resultView(items)
  assert.equal(r.got, 18)
  assert.equal(r.ratio, 0.6)
  assert.equal(r.g, 0.8)
  assert.match(r.line, /결과가 60%라서 과정 점수의 80%만 인정/)
  assert.match(resultView([{ key: 'delivery', checks: [check('R', 'AWARDED', 30, 0)] }]).line, /그대로 인정/)
  assert.equal(resultView([{ key: 'usage', checks: [] }]), null)
})

test('evidenceKind: #T번호, 후속 Q번호, 파일명, 그 외 글자', () => {
  assert.deepEqual(evidenceKind('#T03'), { kind: 'turn', turn: 3 })
  assert.deepEqual(evidenceKind('후속 Q2'), { kind: 'followup', q: 2 })
  assert.deepEqual(evidenceKind('NOTES.md'), { kind: 'file', name: 'NOTES.md' })
  assert.deepEqual(evidenceKind('src/main/App.java'), { kind: 'file', name: 'src/main/App.java' })
  assert.deepEqual(evidenceKind('tool_call: run'), { kind: 'text', text: 'tool_call: run' })
  assert.deepEqual(evidenceKind('copy paste'), { kind: 'text', text: 'copy paste' })
})

test('hiddenSummary: 설명이 있으면 같이, 없으면 요약만, 사례가 없으면 null', () => {
  const t = [
    { name: 'a', passed: true },
    { name: 'b', passed: false },
    { name: 'c', passed: true },
  ]
  assert.deepEqual(hiddenSummary({ hiddenTests: t }), { text: '숨은 테스트 케이스 3개 중 2개 통과', note: null })
  assert.equal(hiddenSummary({ hiddenTests: t, hiddenTestsNote: '재고 복구를 확인합니다' }).note, '재고 복구를 확인합니다')
  assert.equal(hiddenSummary({ hiddenTests: [] }), null)
  assert.equal(hiddenSummary({}), null)
})
