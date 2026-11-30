import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FAST_POLL_MS, SLOW_POLL_MS, STATE_LABEL, activeParticipantsFrom, activeParticipantsWarning, autoStopNotice,
  canStart, canStop, formatUptime, formatUsd, pollIntervalMs,
} from '../src/pages/console/visionServerView.ts'

const status = (o = {}) => ({
  state: 'READY', errorReason: null, startedAt: null, uptimeSeconds: 0, costPerHourUsd: 0.5, costUsd: 0,
  gpuName: null, activeParticipants: 0, idleSince: null, autoStopAt: null, ...o,
})

test('상태 이름은 한국어 다섯 가지다', () => {
  assert.deepEqual(Object.values(STATE_LABEL), ['꺼짐', '켜는 중', '준비됨', '끄는 중', '오류'])
})

test('켜는 중·끄는 중에는 빨리, 그 밖에는 느리게 불러온다', () => {
  assert.equal(pollIntervalMs('STARTING'), FAST_POLL_MS)
  assert.equal(pollIntervalMs('STOPPING'), FAST_POLL_MS)
  for (const s of ['OFF', 'READY', 'ERROR', undefined]) assert.equal(pollIntervalMs(s), SLOW_POLL_MS)
})

test('켜기·끄기 버튼은 상태에 맞을 때만 열린다', () => {
  assert.deepEqual(['OFF', 'STARTING', 'READY', 'STOPPING', 'ERROR'].map(canStart), [true, false, false, false, true])
  assert.deepEqual(['OFF', 'STARTING', 'READY', 'STOPPING', 'ERROR'].map(canStop), [false, true, true, false, true])
})

test('켜진 시간과 요금 표기', () => {
  assert.equal(formatUptime(40), '40초')
  assert.equal(formatUptime(200), '3분 20초')
  assert.equal(formatUptime(3900), '1시간 5분')
  assert.equal(formatUsd(1.234), '$1.23')
  assert.equal(formatUsd(null), '—')
})

test('자동 끄기 안내는 준비됨·응시자 0명·예정 시각이 있을 때만', () => {
  const at = new Date(2026, 10, 30, 14, 5).toISOString()
  assert.equal(autoStopNotice(status({ autoStopAt: at })), '응시자가 없어 14:05 에 자동으로 꺼집니다')
  assert.equal(autoStopNotice(status({ autoStopAt: at, activeParticipants: 2 })), null)
  assert.equal(autoStopNotice(status({ autoStopAt: null })), null)
  assert.equal(autoStopNotice(status({ autoStopAt: at, state: 'OFF' })), null)
})

test('끄기 409 ACTIVE_PARTICIPANTS 만 응시자 수로 읽는다', () => {
  const err = (status, body) => Object.assign(new Error('x'), { status, body })
  assert.equal(activeParticipantsFrom(err(409, { code: 'ACTIVE_PARTICIPANTS', activeParticipants: 3 })), 3)
  assert.equal(activeParticipantsFrom(err(409, { code: 'OTHER' })), null)
  assert.equal(activeParticipantsFrom(err(500, { code: 'ACTIVE_PARTICIPANTS', activeParticipants: 3 })), null)
  assert.equal(activeParticipantsFrom('boom'), null)
  assert.equal(activeParticipantsWarning(3), '시험 중인 응시자가 3명 있습니다')
})
