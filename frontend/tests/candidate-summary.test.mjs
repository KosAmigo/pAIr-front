// 실전 응시자 결과 요약: 409 는 기다림, 그 밖의 오류는 숨김, 기다릴 때만 다시 읽고 횟수 제한이 있다
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SUMMARY_MAX_POLLS, SUMMARY_POLL_MS, summaryFromError, summaryPollInterval } from '../src/data/candidateSummary.ts'

test('summaryFromError: 409 만 pending, 403 과 그 밖은 hidden', () => {
  assert.deepEqual(summaryFromError(409), { state: 'pending' })
  assert.deepEqual(summaryFromError(403), { state: 'hidden' })
  assert.deepEqual(summaryFromError(500), { state: 'hidden' })
  assert.deepEqual(summaryFromError(undefined), { state: 'hidden' })
})

test('summaryPollInterval: pending 일 때만 다시 읽고, 횟수를 넘으면 멈춘다', () => {
  const q = (data, dataUpdateCount = 1) => ({ state: { data, dataUpdateCount } })
  assert.equal(summaryPollInterval(q({ state: 'pending' })), SUMMARY_POLL_MS)
  assert.equal(summaryPollInterval(q({ state: 'pending' }, SUMMARY_MAX_POLLS)), false)
  assert.equal(summaryPollInterval(q({ state: 'ready', rows: [] })), false)
  assert.equal(summaryPollInterval(q({ state: 'hidden' })), false)
  assert.equal(summaryPollInterval(q(undefined)), false)
})
