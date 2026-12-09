import assert from 'node:assert/strict'
import { test } from 'node:test'
import { allTimes, hideFoldedVariants, timeBucket, toggleTime, viewTasks } from '../src/data/selfTaskList.ts'
import { taskCardLabel, taskTierTip } from '../src/data/taskCard.ts'

const t = (id, type, minutes, title, desc = '') => ({ id, type, minutes, title, description: [desc] })
const TASKS = [
  t('A1', 'dev', 20, '로그 파서', '로그에서 오류 줄만 모은다'),
  t('A2', 'dev', 40, '주문 취소 재고', '취소하면 재고가 돌아와야 한다'),
  t('A3', 'dev', 60, '쿠폰 할인 계산'),
  t('B1', 'biz', 40, '신규 기능 기획안', '로그인 개선안을 쓴다'),
  t('B2', 'biz', 60, '캠페인 기획안'),
]

test('timeBucket: 가장 가까운 20/40/60 칸', () => {
  assert.equal(timeBucket(20), 20)
  assert.equal(timeBucket(45), 40)
  assert.equal(timeBucket(55), 60)
  assert.equal(timeBucket(10), 20)
})

test('toggleTime: 기본은 전부, 하나 끄고 켜기, 전부 꺼지면 전부로 돌아간다', () => {
  const none = toggleTime(toggleTime(toggleTime(allTimes(), 20), 40), 60)
  assert.deepEqual([...none].sort(), [20, 40, 60])
  const two = toggleTime(allTimes(), 20)
  assert.deepEqual([...two].sort(), [40, 60])
  assert.deepEqual([...toggleTime(two, 20)].sort(), [20, 40, 60])
  assert.equal(allTimes().size, 3)
})

test('viewTasks: 탭은 track 기준이고 개수는 탭마다 센다', () => {
  const all = viewTasks(TASKS, { tab: 'ALL', q: '', times: allTimes() })
  assert.equal(all.rows.length, 5)
  assert.deepEqual(all.counts, { ALL: 5, dev: 3, biz: 2 })
  const dev = viewTasks(TASKS, { tab: 'dev', q: '', times: allTimes() })
  assert.deepEqual(
    dev.rows.map((r) => r.id),
    ['A1', 'A2', 'A3'],
  )
  const biz = viewTasks(TASKS, { tab: 'biz', q: '', times: allTimes() })
  assert.deepEqual(
    biz.rows.map((r) => r.id),
    ['B1', 'B2'],
  )
  assert.equal(biz.searching, false)
})

test('viewTasks: 시간 칩 여러 개를 함께 걸고, 개수에도 반영된다', () => {
  const v = viewTasks(TASKS, { tab: 'ALL', q: '', times: new Set([20, 60]) })
  assert.deepEqual(
    v.rows.map((r) => r.id),
    ['A1', 'A3', 'B2'],
  )
  assert.deepEqual(v.counts, { ALL: 3, dev: 2, biz: 1 })
})

test('viewTasks: 검색어가 있으면 탭과 상관없이 제목과 요약에서 전체를 찾는다', () => {
  const v = viewTasks(TASKS, { tab: 'biz', q: '로그', times: allTimes() })
  assert.equal(v.searching, true)
  assert.deepEqual(
    v.rows.map((r) => r.id),
    ['A1', 'B1'],
  )
  assert.deepEqual(v.counts, { ALL: 2, dev: 1, biz: 1 })
  assert.equal(viewTasks(TASKS, { tab: 'ALL', q: '없는말', times: allTimes() }).rows.length, 0)
  // 공백이나 대소문자 차이, 초성도 걸린다
  assert.deepEqual(
    viewTasks(TASKS, { tab: 'ALL', q: '주문취소', times: allTimes() }).rows.map((r) => r.id),
    ['A2'],
  )
  assert.deepEqual(
    viewTasks(TASKS, { tab: 'ALL', q: 'ㅋㅍ', times: allTimes() }).rows.map((r) => r.id),
    ['A3', 'B2'],
  )
})

test('viewTasks: 검색어가 공백뿐이면 검색이 아니다', () => {
  const v = viewTasks(TASKS, { tab: 'dev', q: '   ', times: allTimes() })
  assert.equal(v.searching, false)
  assert.equal(v.rows.length, 3)
})

test('taskTierTip: 티어가 있으면 그 수준 과제, 없으면 배치 중 안내', () => {
  assert.equal(taskTierTip('골드'), '골드 수준 과제: 골드 응시자가 평균 50점쯤 받는 과제')
  assert.equal(taskTierTip(null), '배치 중: 첫 응시 5회부터 티어가 정해져요')
})

test('taskCardLabel: 제목, 직군, 시간, 티어를 접근성 이름에 담는다', () => {
  assert.equal(
    taskCardLabel({ title: '로그 파서', track: '개발', minutes: 20, tierLabel: '골드' }),
    '로그 파서, 개발, 20분, 골드 수준 과제',
  )
  assert.equal(taskCardLabel({ title: '기획안', track: '비개발', minutes: 40, tierLabel: null }), '기획안, 비개발, 40분, 티어 배치 중')
})

test('hideFoldedVariants: 기준 과제가 있으면 언어판 줄은 숨기고, 기준이 없으면 둔다', () => {
  const list = [{ id: 'A1' }, { id: 'A1-py' }, { id: 'A1-cpp' }, { id: 'Z9-py' }]
  assert.deepEqual(
    hideFoldedVariants(list).map((r) => r.id),
    ['A1', 'Z9-py'],
  )
})
