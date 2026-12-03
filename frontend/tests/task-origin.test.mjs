import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isLiveOrigin, originLinkOf, LIVE_ORIGIN_LABEL, LIVE_ORIGIN_TIP } from '../src/data/taskOrigin.ts'

test('isLiveOrigin: LIVE_RETIRED 만 배지, 없음, null, 모르는 값은 아님', () => {
  assert.equal(isLiveOrigin({ origin: 'LIVE_RETIRED' }), true)
  assert.equal(isLiveOrigin({ origin: null }), false)
  assert.equal(isLiveOrigin({}), false)
  assert.equal(isLiveOrigin({ origin: 'SOMETHING_NEW' }), false)
})

test('배지 글: 실전 출신, 올리면 회사 이름 없는 설명', () => {
  assert.equal(LIVE_ORIGIN_LABEL, '실전 출신')
  assert.equal(LIVE_ORIGIN_TIP, '기업 실전 시험에 쓰였던 과제예요')
})

test('originLinkOf: 코드가 있으면 실전 과제 상세 링크, 없으면 null', () => {
  assert.deepEqual(originLinkOf({ originTaskCode: 'L-12' }), { to: '/console/tasks/L-12', label: '실전 과제 L-12에서 옮김' })
  assert.equal(originLinkOf({ originTaskCode: null }), null)
  assert.equal(originLinkOf({ originTaskCode: '  ' }), null)
  assert.equal(originLinkOf({}), null)
})
