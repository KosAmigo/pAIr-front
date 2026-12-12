// 리포트 폴링 간격: SCORING 은 2초(오래 걸리면 느리게), ERROR 는 몇 번만 느리게 다시 읽는다
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  REPORT_ERROR_POLL_COUNT,
  REPORT_ERROR_POLL_MS,
  REPORT_POLL_MS,
  REPORT_SLOW_AFTER,
  REPORT_SLOW_POLL_MS,
  reportPollInterval,
} from '../src/data/reportPoll.ts'

const q = (status, dataUpdateCount = 1) => ({ state: { data: status ? { status } : undefined, dataUpdateCount } })

test('SCORING 은 2초마다, 오래 걸리면 느린 간격으로 읽는다', () => {
  assert.equal(reportPollInterval(q('SCORING')), REPORT_POLL_MS)
  assert.equal(reportPollInterval(q('SCORING', REPORT_SLOW_AFTER + 1)), REPORT_SLOW_POLL_MS)
})

test('ERROR 는 처음 몇 번만 30초 간격으로 다시 읽고 그 뒤엔 멈춘다', () => {
  assert.equal(reportPollInterval(q('ERROR')), REPORT_ERROR_POLL_MS)
  assert.equal(reportPollInterval(q('ERROR', REPORT_ERROR_POLL_COUNT)), false)
})

test('DONE, 데이터 없음, poll=false 는 읽지 않는다', () => {
  assert.equal(reportPollInterval(q('DONE')), false)
  assert.equal(reportPollInterval(q(null)), false)
  assert.equal(reportPollInterval(q('SCORING'), false), false)
})
