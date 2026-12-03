import assert from 'node:assert/strict'
import { test } from 'node:test'
import { exposureBadgeOf, exposureLevelOf, exposureTip, formatDay, freshLabel, freshToneOf, hasHighInSlots, parseGenPrefill, retiredItems } from '../src/data/taskExposure.ts'

test('exposureLevelOf: WARN 과 HIGH 만 배지가 된다, LOW 와 빈 칸은 표시 없음', () => {
  assert.equal(exposureLevelOf({ exposure: 'WARN' }), 'WARN')
  assert.equal(exposureLevelOf({ exposure: 'HIGH' }), 'HIGH')
  assert.equal(exposureLevelOf({ exposure: 'LOW' }), null)
  assert.equal(exposureLevelOf({}), null)
  assert.equal(exposureLevelOf({ exposure: null }), null)
  assert.equal(exposureLevelOf({ exposure: 'SOMETHING_NEW' }), null)
})

test('exposureBadgeOf: 글자와 올렸을 때 말', () => {
  assert.deepEqual(exposureBadgeOf({ exposure: 'WARN', exposureCompanies: 3 }), { level: 'WARN', label: '노출 많음', tip: '3개 회사가 사용' })
  assert.deepEqual(exposureBadgeOf({ exposure: 'HIGH', exposureCompanies: 7 }), { level: 'HIGH', label: '교체 필요', tip: '7개 회사가 사용' })
  assert.equal(exposureBadgeOf({ exposure: 'HIGH' }).tip, null)
  assert.equal(exposureBadgeOf({ exposure: 'LOW', exposureCompanies: 1 }), null)
  assert.equal(exposureBadgeOf({}), null)
})

test('exposureTip: 회사 수를 모르면 말이 없다', () => {
  assert.equal(exposureTip(0), '0개 회사가 사용')
  assert.equal(exposureTip(undefined), null)
  assert.equal(exposureTip(null), null)
})

test('hasHighInSlots: 칸에 HIGH 과제가 있을 때만', () => {
  assert.equal(hasHighInSlots([{ task: { exposure: 'LOW' } }, { task: null }]), false)
  assert.equal(hasHighInSlots([{ task: { exposure: 'WARN' } }]), false)
  assert.equal(hasHighInSlots([{ task: { exposure: 'LOW' } }, { task: { exposure: 'HIGH' } }]), true)
  assert.equal(hasHighInSlots([{ task: {} }]), false)
})

const item = (code, o = {}) => ({ code, title: `과제 ${code}`, track: 'DEV', format: 'CODE', minutes: 40, exposure: 'HIGH', exposureCompanies: 5, lastUsedAt: null, freshInSlot: 3, ...o })

test('retiredItems: retired 만, 최근 은퇴가 먼저, 날짜 없으면 뒤, 원본은 그대로', () => {
  const src = [
    item('a', { retired: true, retiredAt: '2026-11-01T00:00:00Z' }),
    item('b', { retired: false }),
    item('c', { retired: true }),
    item('d', { retired: true, retiredAt: '2026-12-02T00:00:00Z' }),
    item('e'),
  ]
  assert.deepEqual(retiredItems(src).map((t) => t.code), ['d', 'a', 'c'])
  assert.deepEqual(src.map((t) => t.code), ['a', 'b', 'c', 'd', 'e'])
  assert.deepEqual(retiredItems([]), [])
})

test('freshToneOf: 0개는 alert, 1개는 caution, 그 밖은 normal', () => {
  assert.equal(freshToneOf(0), 'alert')
  assert.equal(freshToneOf(1), 'caution')
  assert.equal(freshToneOf(2), 'normal')
  assert.equal(freshToneOf(undefined), 'normal')
  assert.equal(freshLabel(0), '같은 칸 남은 과제 0개')
})

test('formatDay: 날짜만 읽고, 없으면 대신할 말', () => {
  assert.equal(formatDay('2026-12-03T10:20:30Z'), '2026년 12월 3일')
  assert.equal(formatDay(null), '사용 기록 없음')
  assert.equal(formatDay('이상한 값', '-'), '-')
})

test('parseGenPrefill: 주소 쿼리를 읽고, 모르는 값은 버린다', () => {
  assert.deepEqual(parseGenPrefill('?track=BIZ&minutes=20&usage=LIVE'), { track: 'BIZ', minutes: 20, usage: 'LIVE' })
  assert.deepEqual(parseGenPrefill('?track=ETC&minutes=45&usage=NO'), {})
  assert.deepEqual(parseGenPrefill(''), {})
})
