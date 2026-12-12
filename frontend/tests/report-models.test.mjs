import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  clip,
  deltaText,
  evalRows,
  feedbackByKey,
  firstLine,
  focusView,
  growCards,
  historyChanges,
  isSplit,
  positionText,
  proctorRows,
  ratingChange,
  strengthRows,
  timeUsage,
} from '../src/data/reportModels.ts'

const task = (code) => ({ code, title: `과제 ${code}`, track: 'DEV', minutes: 30, origin: null })

test('growCards: 이유 없는 칸과 같은 역량은 버리고 최대 2개, 연습 3개, 과제 2개', () => {
  const c = {
    grow: [
      {
        competency: 'control',
        reason: 'AI 답을 실행해 보지 않았어요',
        practice: ['a', 'b', 'c', 'd'],
        tasks: [task('A1'), task('A2'), task('A3')],
      },
      { competency: 'control', reason: '중복', practice: [] },
      { competency: 'usage', reason: '  ', practice: ['x'] },
      { competency: 'delivery', reason: '끝까지 돌려 보지 못했어요' },
      { competency: 'potential', reason: '세 번째는 잘린다' },
    ],
  }
  const g = growCards(c)
  assert.deepEqual(
    g.map((x) => x.key),
    ['control', 'delivery'],
  )
  assert.equal(g[0].name, 'AI 통제력')
  assert.deepEqual(g[0].practice, ['a', 'b', 'c'])
  assert.equal(g[0].tasks.length, 2)
  assert.deepEqual(g[1].practice, [])
  assert.deepEqual(g[1].tasks, [])
})

test('growCards: coaching 이 없거나 grow 가 없으면 빈 배열', () => {
  assert.deepEqual(growCards(null), [])
  assert.deepEqual(growCards(undefined), [])
  assert.deepEqual(growCards({}), [])
  assert.deepEqual(growCards({ grow: null }), [])
})

test('feedbackByKey: 세 줄이 다 있는 역량만', () => {
  const m = feedbackByKey({
    items: [
      { competency: 'usage', did: '질문마다 목표를 적었어요', why: '목표가 있으면 답이 정확해요', next: '자료도 같이 붙여 보세요' },
      { competency: 'control', did: '확인했어요', why: '', next: '다음' },
    ],
  })
  assert.deepEqual([...m.keys()], ['usage'])
  assert.equal(m.get('usage').name, 'AI 활용력')
  assert.equal(feedbackByKey(null).size, 0)
})

test('ratingChange: 오른 점수와 티어 변화', () => {
  const r = ratingChange({ rating: { before: 1000, after: 1042, tier: 'GOLD', tierBefore: 'SILVER' } })
  assert.equal(r.delta, 42)
  assert.equal(r.up, true)
  assert.equal(r.tierUp, true)
  assert.equal(r.tierChanged, true)
})

test('ratingChange: 내려가거나 같은 티어면 축하 대상이 아님, 처음 받은 티어는 오른 것', () => {
  const down = ratingChange({ rating: { before: 1100, after: 1080, tier: 'GOLD', tierBefore: 'GOLD' } })
  assert.equal(down.delta, -20)
  assert.equal(down.up, false)
  assert.equal(down.tierUp, false)
  assert.equal(down.tierChanged, false)
  const first = ratingChange({ rating: { before: 900, after: 950, tier: 'BRONZE', tierBefore: null } })
  assert.equal(first.tierUp, true)
  const lower = ratingChange({ rating: { before: 1200, after: 1150, tier: 'SILVER', tierBefore: 'GOLD' } })
  assert.equal(lower.tierUp, false)
  assert.equal(lower.tierChanged, true)
})

test('ratingChange: rating 이 없으면 null', () => {
  assert.equal(ratingChange(null), null)
  assert.equal(ratingChange({ rating: null }), null)
})

test('historyChanges: 오래된 순으로 정렬하고 직전 대비 변화를 낸다', () => {
  const c = {
    history: [
      { attemptId: '2', taskTitle: 'b', finishedAt: '2026-11-20T00:00:00Z', scores: { control: 9, usage: 12 } },
      { attemptId: '1', taskTitle: 'a', finishedAt: '2026-11-10T00:00:00Z', scores: { control: 6 } },
    ],
  }
  const rows = historyChanges(c, { usage: 14, control: 11, delivery: 20 })
  assert.deepEqual(
    rows.map((r) => r.key),
    ['usage', 'control'],
  )
  const control = rows.find((r) => r.key === 'control')
  assert.deepEqual(control.points, [6, 9, 11])
  assert.equal(control.delta, 2)
  assert.equal(rows.find((r) => r.key === 'usage').delta, 2)
})

test('historyChanges: 이번 응시 자신이 섞여 와도 빼고 직전 응시와 비교한다', () => {
  const c = {
    history: [
      { attemptId: '3', taskTitle: 'c', finishedAt: '2026-11-30T00:00:00Z', scores: { control: 11 } },
      { attemptId: '2', taskTitle: 'b', finishedAt: '2026-11-20T00:00:00Z', scores: { control: 9 } },
    ],
  }
  const control = historyChanges(c, { control: 11 }, 3).find((r) => r.key === 'control')
  assert.deepEqual(control.points, [9, 11])
  assert.equal(control.delta, 2)
})

test('historyChanges: 첫 응시면 자기 자신만 있어도 비교하지 않는다', () => {
  const c = { history: [{ attemptId: '1', taskTitle: 'a', finishedAt: '2026-11-10T00:00:00Z', scores: { control: 6 } }] }
  assert.deepEqual(historyChanges(c, { control: 6 }, '1'), [])
})

test('historyChanges: 지난 기록이 없으면 빈 배열, deltaText', () => {
  assert.deepEqual(historyChanges({ history: [] }, { usage: 10 }), [])
  assert.deepEqual(historyChanges(null, { usage: 10 }), [])
  assert.equal(deltaText(3), '+3')
  assert.equal(deltaText(-2), '-2')
  assert.equal(deltaText(0), '그대로')
  assert.equal(deltaText(null), '')
})

test('positionText: N명 중 M위, 상위 P%', () => {
  assert.equal(positionText({ rank: 3, of: 40 }), '40명 중 3위, 상위 8%')
  assert.equal(positionText({ rank: 1, of: 1 }), '1명 중 1위')
  assert.equal(positionText({ rank: 1, of: 3 }), '3명 중 1위, 상위 34%')
  assert.equal(positionText({ rank: null, of: 10 }), null)
  assert.equal(positionText({ rank: 11, of: 10 }), null)
  assert.equal(positionText(null), null)
})

test('isSplit: 엇갈림만 true', () => {
  assert.equal(isSplit('SPLIT'), true)
  assert.equal(isSplit('AGREE'), false)
  assert.equal(isSplit(undefined), false)
})

test('evalRows: 역량 표 순서, 중점 표시, 엇갈림, 근거는 턴 번호와 글이 있는 것만', () => {
  const rows = evalRows({
    total: 80,
    focus: { key: 'ACCURACY', label: '정확성', competencies: ['control'] },
    items: [
      { competency: 'delivery', score: 24, max: 30, agreement: 'AGREE', evidence: [] },
      {
        competency: 'control',
        score: 9,
        max: 15,
        agreement: 'SPLIT',
        evidence: [
          { turn: 3, quote: '그대로 붙였어요' },
          { turn: 4, quote: '' },
        ],
      },
      { competency: 'usage', score: 0, max: 0 },
    ],
  })
  assert.deepEqual(
    rows.map((r) => r.key),
    ['control', 'delivery'],
  )
  assert.equal(rows[0].focus, true)
  assert.equal(rows[0].split, true)
  assert.equal(rows[0].evidence.length, 1)
  assert.equal(rows[0].ratio, 0.6)
  assert.equal(rows[1].focus, false)
  assert.deepEqual(evalRows(null), [])
})

test('focusView: 중점과 그 역량 점수', () => {
  const f = focusView({
    total: 1,
    focus: { key: 'K', label: '통제 중심', competencies: ['control', 'usage'] },
    focusScores: { control: 12 },
  })
  assert.equal(f.label, '통제 중심')
  assert.deepEqual(f.rows, [
    { key: 'control', name: 'AI 통제력', score: 12 },
    { key: 'usage', name: 'AI 활용력', score: null },
  ])
  assert.equal(focusView({ total: 1, focus: null }), null)
})

test('firstLine, clip', () => {
  assert.equal(firstLine(['  ', '첫째', '둘째']), '첫째')
  assert.equal(firstLine([]), null)
  assert.equal(firstLine(null), null)
  assert.equal(clip('가'.repeat(100), 10), `${'가'.repeat(9)}…`)
  assert.equal(clip('a\n b', 10), 'a b')
})

test('proctorRows: 개수 많은 순', () => {
  const rows = proctorRows({ total: 5, proctor: { total: 6, byType: { PASTE: 1, TAB_HIDDEN: 4, PHONE: 0, NO_FACE: 1 } } }, (t) => t)
  assert.deepEqual(
    rows.map((r) => [r.type, r.count]),
    [
      ['TAB_HIDDEN', 4],
      ['NO_FACE', 1],
      ['PASTE', 1],
    ],
  )
  assert.deepEqual(
    proctorRows({ total: 1, proctor: null }, (t) => t),
    [],
  )
})

test('timeUsage: 쓴 시간과 제한, 자동 제출', () => {
  const t = timeUsage({ total: 1, timeUsedSec: 3600, timeLimitSec: 5400, autoSubmitted: true })
  assert.equal(t.used, '60분')
  assert.equal(t.limit, '90분')
  assert.ok(Math.abs(t.ratio - 0.6667) < 0.001)
  assert.equal(t.over, false)
  assert.equal(t.autoSubmitted, true)
  assert.equal(timeUsage({ total: 1, timeUsedSec: 100, timeLimitSec: null }).limit, null)
  assert.equal(timeUsage({ total: 1 }), null)
})

test('strengthRows: 점수 없이 역량 순서로, 빈 칸은 버림', () => {
  const rows = strengthRows([
    { competency: 'delivery', strength: '끝까지 돌아가게 만들었어요' },
    { competency: 'usage', strength: '질문이 구체적이에요' },
    { competency: 'control', strength: '' },
  ])
  assert.deepEqual(
    rows.map((r) => r.key),
    ['usage', 'delivery'],
  )
  assert.deepEqual(strengthRows(null), [])
  assert.deepEqual(strengthRows([]), [])
})
