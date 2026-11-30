import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pageItems } from '../src/lib/pageRange.ts'

// 화면 쪽수는 1부터, 인자 page 는 서버와 같은 0부터다. 'gap' 은 생략(…) 자리
test('전체 쪽수가 7 이하면 모든 쪽을 보여 준다', () => {
  assert.deepEqual(pageItems(0, 1), [1])
  assert.deepEqual(pageItems(2, 5), [1, 2, 3, 4, 5])
  assert.deepEqual(pageItems(6, 7), [1, 2, 3, 4, 5, 6, 7])
})

test('앞쪽에 있으면 뒤만 줄인다', () => {
  assert.deepEqual(pageItems(0, 20), [1, 2, 3, 4, 5, 'gap', 20])
  assert.deepEqual(pageItems(3, 20), [1, 2, 3, 4, 5, 'gap', 20])
})

test('가운데 있으면 양쪽을 줄인다', () => {
  assert.deepEqual(pageItems(9, 20), [1, 'gap', 9, 10, 11, 'gap', 20])
})

test('뒤쪽에 있으면 앞만 줄인다', () => {
  assert.deepEqual(pageItems(16, 20), [1, 'gap', 16, 17, 18, 19, 20])
  assert.deepEqual(pageItems(19, 20), [1, 'gap', 16, 17, 18, 19, 20])
})

test('쪽수가 많으면 칸 수가 늘 7개라 넘겨도 버튼 위치가 흔들리지 않는다', () => {
  for (let p = 0; p < 30; p++) assert.equal(pageItems(p, 30).length, 7)
})

test('쪽이 없거나 범위를 벗어난 값은 안전하게 다룬다', () => {
  assert.deepEqual(pageItems(0, 0), [])
  assert.deepEqual(pageItems(50, 3), [1, 2, 3])
  assert.deepEqual(pageItems(-2, 20), [1, 2, 3, 4, 5, 'gap', 20])
})
