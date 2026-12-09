import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_DIR, nextSort, sortTasks } from '../src/data/selfTaskSort.ts'

const ids = (list) => list.map((t) => t.id)
const t = (id, title, extra = {}) => ({ id, title, ...extra })

test('티어순: 오름차순은 브론즈부터, 내림차순은 챌린저부터, 배치 중(티어 없음)은 방향과 상관없이 맨 뒤', () => {
  const list = [
    t('g', '가', { tier: 'GOLD' }),
    t('n', '나', { tier: null }),
    t('b', '다', { tier: 'BRONZE' }),
    t('c', '라', { tier: 'CHALLENGER' }),
  ]
  assert.deepEqual(ids(sortTasks(list, 'tier', 'asc')), ['b', 'g', 'c', 'n'])
  assert.deepEqual(ids(sortTasks(list, 'tier', 'desc')), ['c', 'g', 'b', 'n'])
})

test('티어순: 같은 티어는 방향과 상관없이 ratedCount 많은 순, 그다음 제목', () => {
  const list = [
    t('a', '나', { tier: 'GOLD', ratedCount: 5 }),
    t('b', '가', { tier: 'GOLD', ratedCount: 5 }),
    t('c', '다', { tier: 'GOLD', ratedCount: 20 }),
    t('d', '라', { tier: 'GOLD' }),
  ]
  for (const dir of ['asc', 'desc']) assert.deepEqual(ids(sortTasks(list, 'tier', dir)), ['c', 'b', 'a', 'd'])
})

test('인기순: 응시자 수, 응시자 0은 방향과 상관없이 맨 뒤, 동점은 제목 가나다순', () => {
  const list = [
    t('a', '다', { people: 3 }),
    t('z', '가', { people: 0 }),
    t('b', '나', { people: 10 }),
    t('c', '가나', { people: 3 }),
    t('u', '마'),
  ]
  assert.deepEqual(ids(sortTasks(list, 'popular', 'desc')), ['b', 'c', 'a', 'z', 'u'])
  assert.deepEqual(ids(sortTasks(list, 'popular', 'asc')), ['c', 'a', 'b', 'z', 'u'])
})

test('평점순: 평균 별점, 평균이 없거나 별점 3개 미만이면 맨 뒤', () => {
  const list = [
    t('a', '가', { averageStars: 4.2, starCount: 10 }),
    t('b', '나', { averageStars: 4.8, starCount: 3 }),
    t('c', '다', { averageStars: null, starCount: 2 }),
    t('d', '라', { averageStars: 5, starCount: 2 }),
    t('e', '마'),
  ]
  assert.deepEqual(ids(sortTasks(list, 'rating', 'desc')), ['b', 'a', 'c', 'd', 'e'])
  assert.deepEqual(ids(sortTasks(list, 'rating', 'asc')), ['a', 'b', 'c', 'd', 'e'])
})

test('sortTasks: 원본을 바꾸지 않고, 같은 입력은 항상 같은 순서', () => {
  const list = [t('b', '나', { people: 1 }), t('a', '가', { people: 1 })]
  const copy = [...list]
  assert.deepEqual(ids(sortTasks(list, 'popular', 'desc')), ['a', 'b'])
  assert.deepEqual(list, copy)
})

test('nextSort: 켜진 버튼을 다시 누르면 방향 반전, 다른 버튼은 그 정렬의 기본 방향', () => {
  assert.deepEqual(DEFAULT_DIR, { tier: 'asc', popular: 'desc', rating: 'desc' })
  assert.deepEqual(nextSort({ key: 'tier', dir: 'asc' }, 'tier'), { key: 'tier', dir: 'desc' })
  assert.deepEqual(nextSort({ key: 'tier', dir: 'desc' }, 'tier'), { key: 'tier', dir: 'asc' })
  assert.deepEqual(nextSort({ key: 'tier', dir: 'desc' }, 'popular'), { key: 'popular', dir: 'desc' })
  assert.deepEqual(nextSort({ key: 'popular', dir: 'asc' }, 'tier'), { key: 'tier', dir: 'asc' })
})
