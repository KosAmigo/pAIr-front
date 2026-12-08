import assert from 'node:assert/strict'
import { test } from 'node:test'
import { summarize, taskRows } from '../src/data/dashboardSummary.ts'

// 역량 점수: 배점은 usage 20, control 15, decomposition 10, delegation 10, delivery 30, potential 15 (합 100)
const done = (id, taskId, startedAt, total, scores = {}, extra = {}) => ({
  id,
  taskId,
  taskTitle: `제목 ${taskId}`,
  taskType: 'dev',
  startedAt,
  status: 'DONE',
  total,
  usage: 10,
  control: 7.5,
  decomposition: 5,
  delegation: 5,
  delivery: 15,
  potential: 7.5,
  ...scores,
  ...extra,
})

test('응시가 없으면 빈 요약이다', () => {
  const s = summarize([])
  assert.equal(s.attemptCount, 0)
  assert.equal(s.avgTotal, null)
  assert.equal(s.strongest, null)
  assert.deepEqual(s.trend, [])
})

test('응시 1개: 평균은 그 점수, 추이는 점 하나, 최근 대비는 없다', () => {
  const s = summarize([done('a', 'T1', '2026-12-01T10:00:00', 50)])
  assert.equal(s.avgTotal, 50)
  assert.equal(s.vsAverage, null)
  assert.equal(s.trend.length, 1)
  assert.equal(s.weakest, null)
  assert.equal(s.competencies.length, 6)
  assert.ok(s.competencies.every((c) => c.avg === 50))
})

test('역량 평균은 배점이 달라도 100점 만점으로 환산해 가장 강한 역량과 기를 역량을 고른다', () => {
  const s = summarize([
    done('a', 'T1', '2026-12-01T10:00:00', 60, { usage: 20, delivery: 6 }),
    done('b', 'T2', '2026-12-02T10:00:00', 70, { usage: 10, delivery: 12 }),
  ])
  const by = Object.fromEntries(s.competencies.map((c) => [c.key, c.avg]))
  assert.equal(by.usage, 75) // (20+10)/2 / 20
  assert.equal(by.delivery, 30) // (6+12)/2 / 30
  assert.equal(s.strongest.key, 'usage')
  assert.equal(s.weakest.key, 'delivery')
  assert.equal(s.avgTotal, 65)
  assert.equal(s.latestTotal, 70)
  assert.equal(s.vsAverage, 5)
})

test('언어판은 기준 과제 하나로 묶고, 풀이 중과 빈 응시와 옛 리포트는 평균에서 뺀다', () => {
  const rows = [
    done('a', 'T1', '2026-12-01T10:00:00', 40, {}, { language: 'java' }),
    done('b', 'T1-py', '2026-12-02T10:00:00', 80),
    done('c', 'T1-cpp', '2026-12-03T10:00:00', 60),
    { ...done('d', 'T2', '2026-12-04T10:00:00', null), status: 'SOLVING' },
    done('e', 'T3', '2026-12-05T10:00:00', 90, {}, { legacyReport: true }),
    { id: 'f', taskId: 'T4', taskTitle: 't4', taskType: 'dev', startedAt: '2026-12-06T10:00:00', status: 'SCORING' },
  ]
  const s = summarize(rows)
  assert.equal(s.attemptCount, 5) // 풀이 중만 제외(옛 리포트와 채점 중은 응시로 센다)
  assert.equal(s.scoredCount, 3)
  assert.equal(s.avgTotal, 60)
  assert.equal(s.taskCount, 3) // T1(java, py, cpp), T3, T4
  const t1 = s.tasks.find((t) => t.taskId === 'T1')
  assert.equal(t1.count, 3)
  assert.deepEqual([...t1.languages].sort(), ['cpp', 'java', 'python'])
  assert.equal(t1.avg, 60)
})

test('과제로 거르면 그 기준 과제(언어판 포함)만 센다', () => {
  const rows = [
    done('a', 'T1', '2026-12-01T10:00:00', 40),
    done('b', 'T1-py', '2026-12-02T10:00:00', 80),
    done('c', 'T2', '2026-12-03T10:00:00', 10),
  ]
  const s = summarize(rows, 'T1')
  assert.equal(s.attemptCount, 2)
  assert.equal(s.avgTotal, 60)
  assert.equal(taskRows(rows).length, 2)
})

test('추이는 최근 10회만, 오래된 순서로 준다', () => {
  const rows = Array.from({ length: 12 }, (_, i) => done(`r${i}`, 'T1', `2026-12-${String(i + 1).padStart(2, '0')}T10:00:00`, i * 5))
  const s = summarize(rows)
  assert.equal(s.trend.length, 10)
  assert.equal(s.trend[0].id, 'r2')
  assert.equal(s.trend[9].id, 'r11')
  assert.equal(s.recent[0].id, 'r11')
})
