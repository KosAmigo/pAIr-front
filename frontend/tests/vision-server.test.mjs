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

import { REQUEST_STATE_LABEL, requestPollIntervalMs, sortRequests } from '../src/pages/console/visionServerView.ts'

const req = (o = {}) => ({ sessionId: 1, companyName: 'A', sessionTitle: 't', startsAt: '2026-12-02T01:00:00Z', requestedAt: '2026-12-01T00:00:00Z', handled: false, ...o })

test('매니저 화면 문구는 대기 중 / 준비됨 두 가지', () => {
  assert.deepEqual(REQUEST_STATE_LABEL, { WAITING: '추론 서버 준비 대기 중', READY: '추론 서버 준비됨' })
})

test('요청 목록은 대기 중이 위, 같은 상태끼리는 시험 시작이 빠른 순이고 원본은 그대로', () => {
  const list = [
    req({ sessionId: 1, handled: true, startsAt: '2026-12-01T01:00:00Z' }),
    req({ sessionId: 2, startsAt: '2026-12-03T01:00:00Z' }),
    req({ sessionId: 3, startsAt: '2026-12-02T01:00:00Z' }),
  ]
  assert.deepEqual(sortRequests(list).map((r) => r.sessionId), [3, 2, 1])
  assert.deepEqual(list.map((r) => r.sessionId), [1, 2, 3])
})

test('대기 중일 때만 더 자주 다시 불러온다', () => {
  assert.ok(requestPollIntervalMs('WAITING') < requestPollIntervalMs('READY'))
  assert.equal(requestPollIntervalMs('NONE'), requestPollIntervalMs(undefined))
})
