import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  applyComposed,
  canSuggest,
  competencyKey,
  competencyName,
  composedIds,
  excludeTaskIds,
  exposureLabels,
  filterTasks,
  focusFirst,
  replaceSlot,
  slotsFromResponse,
  topCompetencyNames,
  totalMinutesOf,
} from '../src/data/composeSlots.ts'

const task = (id, o = {}) => ({
  id,
  code: id,
  title: `과제 ${id}`,
  summary: `요약 ${id}`,
  track: 'DEV',
  format: 'CODE',
  minutes: 20,
  competencies: ['control', 'usage'],
  otherCompanyUses: 0,
  usedByMyCompany: false,
  ...o,
})
const slot = (index, t, o = {}) => ({ index, format: 'CODE', minutes: 20, task: t, candidates: 3, ...o })

test('slotsFromResponse: index 순서로 정리한다', () => {
  const out = slotsFromResponse({ slots: [slot(2, task('c')), slot(0, task('a')), slot(1, task('b'))] })
  assert.deepEqual(
    out.map((s) => s.index),
    [0, 1, 2],
  )
})

test('excludeTaskIds: 지금 칸들의 과제 id 전부, 빈 칸과 중복은 뺀다', () => {
  const slots = [slot(0, task('a')), slot(1, null, { candidates: 0 }), slot(2, task('b')), slot(3, task('a'))]
  assert.deepEqual(excludeTaskIds(slots), ['a', 'b'])
  assert.deepEqual(composedIds(slots), ['a', 'b'])
})

test('replaceSlot: 그 칸만 바뀌고, 후보가 없으면 task 가 null', () => {
  const slots = [slot(0, task('a')), slot(1, task('b'))]
  const next = replaceSlot(slots, 1, task('c'), 2)
  assert.equal(next[0].task.id, 'a')
  assert.equal(next[1].task.id, 'c')
  assert.equal(next[1].candidates, 2)
  const empty = replaceSlot(slots, 0, null, 0)
  assert.equal(empty[0].task, null)
  assert.equal(empty[1].task.id, 'b')
  assert.equal(slots[0].task.id, 'a', '원본은 그대로')
})

test('totalMinutesOf: 빈 칸은 0분', () => {
  assert.equal(totalMinutesOf([slot(0, task('a', { minutes: 20 })), slot(1, null), slot(2, task('b', { minutes: 40 }))]), 60)
})

test('applyComposed: 지난 빠른 구성만 바꾸고 직접 고른 과제는 뒤에 그대로 둔다', () => {
  assert.deepEqual(applyComposed([], [], ['a', 'b']), ['a', 'b'])
  assert.deepEqual(applyComposed(['a', 'b', 'x'], ['a', 'b'], ['a', 'c']), ['a', 'c', 'x'])
  // 직접 고른 과제가 새 결과에 들어오면 한 번만 둔다
  assert.deepEqual(applyComposed(['x', 'a'], [], ['a']), ['a', 'x'])
  // 칸이 비면 그 과제는 빠진다
  assert.deepEqual(applyComposed(['a', 'x'], ['a'], []), ['x'])
})

test('역량 이름: key 도 이름도 쉬운 이름으로, 모르는 값은 그대로', () => {
  assert.equal(competencyName('control'), 'AI 통제력')
  assert.equal(competencyName('AI 활용력'), 'AI 활용력')
  assert.equal(competencyName('unknown'), 'unknown')
  assert.equal(competencyKey('AI 통제력'), 'control')
  assert.equal(competencyKey('delivery'), 'delivery')
  assert.equal(competencyKey('unknown'), null)
  assert.deepEqual(topCompetencyNames(['control', 'usage', 'delivery']), ['AI 통제력', 'AI 활용력'])
  assert.deepEqual(topCompetencyNames(null), [])
})

test('focusFirst: 중점 역량 2개를 맨 앞으로, 나머지는 원래 순서', () => {
  const cols = [{ name: 'AI 활용력' }, { name: 'AI 통제력' }, { name: '문제 분해력' }, { name: 'AI 결과 도출력' }]
  const out = focusFirst(cols, ['delivery', 'decomposition', 'usage'])
  assert.deepEqual(
    out.map((c) => c.name),
    ['문제 분해력', 'AI 결과 도출력', 'AI 활용력', 'AI 통제력'],
  )
  assert.deepEqual(
    out.map((c) => c.focus),
    [true, true, false, false],
  )
  // 중점이 없으면 순서 그대로
  assert.deepEqual(
    focusFirst(cols, null).map((c) => c.name),
    cols.map((c) => c.name),
  )
  assert.ok(focusFirst(cols, undefined).every((c) => c.focus === false))
})

test('exposureLabels: 칸이 없거나 0이면 숨긴다', () => {
  assert.deepEqual(exposureLabels({}), [])
  assert.deepEqual(exposureLabels({ otherCompanyUses: 0, usedByMyCompany: false }), [])
  assert.deepEqual(exposureLabels({ otherCompanyUses: 3, usedByMyCompany: true }), ['다른 회사 3회 사용', '우리 회사 사용함'])
})

test('filterTasks: 제목과 요약에서 찾고, 역량 필터는 key 와 이름 둘 다 맞춘다', () => {
  const list = [
    { title: '쿠폰 계산', summary: '중복 할인', competencies: ['control'] },
    { title: '로그 파서', summary: '쿠폰 로그', competencies: ['AI 활용력'] },
    { title: '기획안', competencies: undefined },
  ]
  assert.equal(filterTasks(list, '쿠폰', null).length, 2)
  assert.equal(filterTasks(list, '중복', null).length, 1)
  assert.equal(filterTasks(list, '', 'control').length, 1)
  assert.equal(filterTasks(list, '', 'usage').length, 1)
  assert.equal(filterTasks(list, '쿠폰', 'usage').length, 1)
  assert.equal(filterTasks(list, '', null).length, 3)
})

test('canSuggest: 셋 다 골라야 한다', () => {
  assert.equal(canSuggest('DEV', 60, 'BALANCE'), true)
  assert.equal(canSuggest('DEV', null, 'BALANCE'), false)
  assert.equal(canSuggest(null, 60, 'BALANCE'), false)
  assert.equal(canSuggest('DEV', 60, null), false)
})
