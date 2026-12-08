import assert from 'node:assert/strict'
import { test } from 'node:test'
import { positionFill, seasonDaysLeft, tierCardState } from '../src/lib/tierCard.ts'

const me = (o) => ({
  nickname: 'a',
  rankingPublic: true,
  mmr: 1600,
  ratedCount: 7,
  placementNeeded: 5,
  seasonRatedCount: 2,
  status: 'RANKED',
  tier: 'PLATINUM',
  topPercent: 12.5,
  rank: 3,
  ...o,
})

test('응시 기록이 없으면 none', () => {
  assert.deepEqual(tierCardState(null), { kind: 'none' })
  assert.deepEqual(tierCardState(me({ mmr: null, tier: null })), { kind: 'none' })
})

test('배치 중이면 진행 칸과 채움을 준다', () => {
  const s = tierCardState(me({ ratedCount: 2, tier: null, status: 'PLACEMENT' }))
  assert.equal(s.kind, 'placement')
  assert.equal(s.done, 2)
  assert.equal(s.needed, 5)
  assert.equal(s.fill, 40)
})

test('중간 티어는 상위 % 로 채움을 계산한다', () => {
  const s = tierCardState(me({}))
  assert.equal(s.kind, 'ranked')
  assert.equal(s.fill, 87.5)
  assert.equal(s.top, false)
  assert.equal(positionFill(null), 0)
  assert.equal(positionFill(120), 0)
  assert.equal(positionFill(-5), 100)
})

test('챌린저는 최고 티어', () => {
  assert.equal(tierCardState(me({ tier: 'CHALLENGER', topPercent: 1 })).top, true)
})

test('이번 시즌 반영이 없으면 참고값 표시용 inactive', () => {
  assert.equal(tierCardState(me({ status: 'INACTIVE' })).inactive, true)
})

test('시즌 남은 날: 중간, 마지막 날, 끝남', () => {
  const end = '2026-12-20T15:00:00Z'
  const t = (s) => new Date(s).getTime()
  assert.deepEqual(seasonDaysLeft(end, t('2026-12-10T15:00:00Z')), { days: 10, lastDay: false, ended: false })
  assert.deepEqual(seasonDaysLeft(end, t('2026-12-10T14:00:00Z')), { days: 11, lastDay: false, ended: false })
  assert.deepEqual(seasonDaysLeft(end, t('2026-12-20T03:00:00Z')), { days: 1, lastDay: true, ended: false })
  assert.deepEqual(seasonDaysLeft(end, t('2026-12-20T15:00:00Z')), { days: 0, lastDay: false, ended: true })
  assert.equal(seasonDaysLeft('bad', 0).ended, true)
})
