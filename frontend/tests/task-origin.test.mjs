import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isLiveOrigin, originLinkOf, LIVE_ORIGIN_LABEL, LIVE_ORIGIN_TIP } from '../src/data/taskOrigin.ts'
import { allTimes, hasLiveOrigin, viewTasks } from '../src/data/selfTaskList.ts'

test('isLiveOrigin: LIVE_RETIRED 만 배지, 없음, null, 모르는 값은 아님', () => {
  assert.equal(isLiveOrigin({ origin: 'LIVE_RETIRED' }), true)
  assert.equal(isLiveOrigin({ origin: null }), false)
  assert.equal(isLiveOrigin({}), false)
  assert.equal(isLiveOrigin({ origin: 'SOMETHING_NEW' }), false)
})

test('배지 글: 기출 과제, 올리면 회사 이름 없는 설명', () => {
  assert.equal(LIVE_ORIGIN_LABEL, '기출 과제')
  assert.equal(LIVE_ORIGIN_TIP, '기업 실전 시험에 출제됐던 과제예요')
})

test('originLinkOf: 코드가 있으면 실전 과제 상세 링크, 없으면 null', () => {
  assert.deepEqual(originLinkOf({ originTaskCode: 'L-12' }), { to: '/console/tasks/L-12', label: '기출: 실전 과제 L-12에서 옮김' })
  assert.equal(originLinkOf({ originTaskCode: null }), null)
  assert.equal(originLinkOf({ originTaskCode: '  ' }), null)
  assert.equal(originLinkOf({}), null)
})

const t = (id, type, minutes, origin) => ({ id, type, minutes, title: `과제 ${id}`, description: [''], origin })

test('기출 과제 필터: 칩을 켜면 기출만, 개수도 기출만 센다. 기출이 없으면 칩 숨김 판정', () => {
  const tasks = [t('A', 'dev', 20, 'LIVE_RETIRED'), t('B', 'dev', 40, null), t('C', 'biz', 40, 'LIVE_RETIRED')]
  assert.equal(hasLiveOrigin(tasks), true)
  assert.equal(hasLiveOrigin([t('B', 'dev', 40)]), false)
  const on = viewTasks(tasks, { tab: 'ALL', q: '', times: allTimes(), liveOrigin: true })
  assert.deepEqual(
    on.rows.map((x) => x.id),
    ['A', 'C'],
  )
  assert.deepEqual(on.counts, { ALL: 2, dev: 1, biz: 1 })
  assert.equal(viewTasks(tasks, { tab: 'ALL', q: '', times: allTimes() }).rows.length, 3)
})
