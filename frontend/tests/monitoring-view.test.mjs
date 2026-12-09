import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  examHealth,
  formatMs,
  formatUptime,
  healthItems,
  lastOf,
  linePath,
  overallLevel,
  percentOf,
} from '../src/pages/console/monitoringView.ts'

const base = {
  heapUsedMb: 200,
  heapMaxMb: 1000,
  cpuPercent: 10,
  dbActive: 2,
  dbPending: 0,
  dbMax: 10,
  gradingPending: 0,
  sandboxRunning: 0,
  scoringQueueUp: true,
}

test('모두 여유 있으면 정상', () => {
  assert.equal(overallLevel(healthItems(base)), 'ok')
})

test('힙 85% 이상, CPU 85% 이상, DB 대기, 채점 21건은 주의', () => {
  for (const patch of [{ heapUsedMb: 850 }, { cpuPercent: 85 }, { dbPending: 1 }, { gradingPending: 21 }]) {
    assert.equal(overallLevel(healthItems({ ...base, ...patch })), 'warn', JSON.stringify(patch))
  }
  assert.equal(overallLevel(healthItems({ ...base, gradingPending: 20 })), 'ok')
})

test('채점 큐가 끊기면 확인 필요, 큐 지표가 없으면(null) 항목 자체를 숨긴다', () => {
  assert.equal(overallLevel(healthItems({ ...base, scoringQueueUp: false })), 'alert')
  const labels = healthItems({ ...base, scoringQueueUp: null, gradingPending: null }).map((i) => i.label)
  assert.deepEqual(labels, ['메모리', 'CPU', 'DB 연결'])
})

test('percentOf 는 0 으로 나누지 않고 100 을 넘기지 않는다', () => {
  assert.equal(percentOf(5, 0), 0)
  assert.equal(percentOf(150, 100), 100)
  assert.equal(percentOf(25, 100), 25)
})

test('linePath: 빈 값은 빈 문자열, 한 점은 점 하나, 최댓값은 맨 위', () => {
  assert.equal(linePath([], 100, 50), '')
  assert.equal(linePath([5], 100, 50), 'M0.0 0.0')
  assert.equal(linePath([0, 10], 100, 50), 'M0.0 50.0 L100.0 0.0')
  assert.equal(linePath([0, 0], 100, 50), 'M0.0 50.0 L100.0 50.0')
})

test('linePath: max 를 주면 그 값이 기준이고 넘는 값은 맨 위에서 자른다', () => {
  assert.equal(linePath([50, 200], 100, 100, 100), 'M0.0 50.0 L100.0 0.0')
})

test('formatUptime 과 lastOf', () => {
  assert.equal(formatUptime(59), '0분')
  assert.equal(formatUptime(3700), '1시간 1분')
  assert.equal(formatUptime(90000), '1일 1시간')
  assert.equal(lastOf([]), 0)
  assert.equal(lastOf([1, 2, 3]), 3)
})

const exam = {
  vision: { state: 'READY', gpuName: null, uptimeSeconds: 0, costUsd: null, activeParticipants: 0 },
  autoSubmit: { closedSessions: 0, submitted: 0, failed: 0, retryingSessions: 0, avgLagMs: 0, maxLagMs: 0 },
  frames: { sent: 100, failed: 0, dropped: 0, droppedPercent: 0, sendAvgMs: 1, sendMaxMs: 2 },
}
const level = (items, label) => items.find((i) => i.label === label)?.level

test('추론 서버: 서버 추론 회차가 진행 중인데 준비됨이 아니면 확인 필요, 회차가 없으면 꺼져 있어도 정상', () => {
  const off = { ...exam, vision: { ...exam.vision, state: 'OFF' } }
  assert.equal(level(examHealth(off, { sessions: 1, serverVisionSessions: 1 }), '추론 서버'), 'alert')
  assert.equal(level(examHealth(off, { sessions: 0, serverVisionSessions: 0 }), '추론 서버'), 'ok')
  assert.equal(level(examHealth({ ...exam, vision: { ...exam.vision, state: 'ERROR' } }), '추론 서버'), 'alert')
  assert.equal(level(examHealth({ ...exam, vision: null }), '추론 서버'), undefined)
})

test('자동 제출: 실패나 재시도 중이면 주의', () => {
  assert.equal(level(examHealth(exam), '자동 제출'), 'ok')
  assert.equal(level(examHealth({ ...exam, autoSubmit: { ...exam.autoSubmit, failed: 1 } }), '자동 제출'), 'warn')
  assert.equal(level(examHealth({ ...exam, autoSubmit: { ...exam.autoSubmit, retryingSessions: 1 } }), '자동 제출'), 'warn')
})

test('감독 사진: 버림 5% 초과나 전달 실패는 주의, 아직 없으면 정상', () => {
  assert.equal(level(examHealth(exam), '감독 사진'), 'ok')
  assert.equal(level(examHealth({ ...exam, frames: { ...exam.frames, droppedPercent: 5 } }), '감독 사진'), 'ok')
  assert.equal(level(examHealth({ ...exam, frames: { ...exam.frames, droppedPercent: 5.1 } }), '감독 사진'), 'warn')
  assert.equal(level(examHealth({ ...exam, frames: { ...exam.frames, failed: 1 } }), '감독 사진'), 'warn')
  assert.equal(examHealth({ ...exam, frames: { ...exam.frames, sent: 0 } }).at(-1).detail, '아직 없음')
})

test('healthItems 는 시험 지표를 함께 주면 항목이 늘어난다', () => {
  assert.equal(healthItems(base).length, 5)
  assert.equal(healthItems(base, exam, { sessions: 0, serverVisionSessions: 0 }).length, 8)
})

test('formatMs', () => {
  assert.equal(formatMs(40), '40ms')
  assert.equal(formatMs(2500), '2.5초')
})
