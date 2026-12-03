import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  criteriaText, exposureBadgeOf, exposureLevelOf, exposureTabCount, exposureTip, formatLastUsed, freshLabel, freshToneOf,
  genHref, hasHighInSlots, parseGenPrefill, sortExposureItems,
} from '../src/data/taskExposure.ts'

const item = (code, exposure, companies, o = {}) => ({
  code, title: `과제 ${code}`, track: 'DEV', format: 'CODE', minutes: 40, exposure, exposureCompanies: companies,
  lastUsedAt: null, status: 'OPEN', freshInSlot: 3, ...o,
})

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

test('freshToneOf: 0개는 alert, 1개는 caution, 그 밖은 normal', () => {
  assert.equal(freshToneOf(0), 'alert')
  assert.equal(freshToneOf(1), 'caution')
  assert.equal(freshToneOf(2), 'normal')
  assert.equal(freshToneOf(undefined), 'normal')
  assert.equal(freshLabel(0), '같은 칸 남은 과제 0개')
  assert.equal(freshLabel(4), '같은 칸 남은 과제 4개')
})

test('criteriaText: 응답의 기준 값으로 만든다', () => {
  assert.equal(criteriaText(3, 5), '3곳 이상 노출 많음, 5곳 이상 교체 필요')
  assert.equal(criteriaText(4, 8), '4곳 이상 노출 많음, 8곳 이상 교체 필요')
})

test('hasHighInSlots: 칸에 HIGH 과제가 있을 때만', () => {
  assert.equal(hasHighInSlots([{ task: { exposure: 'LOW' } }, { task: null }]), false)
  assert.equal(hasHighInSlots([{ task: { exposure: 'WARN' } }]), false)
  assert.equal(hasHighInSlots([{ task: { exposure: 'LOW' } }, { task: { exposure: 'HIGH' } }]), true)
  assert.equal(hasHighInSlots([{ task: {} }]), false)
})

test('sortExposureItems: 교체 필요가 먼저, 같은 단계는 많이 쓰인 순, 원본은 바뀌지 않는다', () => {
  const src = [item('a', 'WARN', 3), item('b', 'HIGH', 5), item('c', 'WARN', 4), item('d', 'HIGH', 9)]
  assert.deepEqual(sortExposureItems(src).map((t) => t.code), ['d', 'b', 'c', 'a'])
  assert.deepEqual(src.map((t) => t.code), ['a', 'b', 'c', 'd'])
})

test('exposureTabCount: 교체 필요가 있으면 그 수, 없으면 전체', () => {
  assert.deepEqual(exposureTabCount([item('a', 'WARN', 3), item('b', 'HIGH', 5), item('c', 'HIGH', 6)]), { n: 2, urgent: true })
  assert.deepEqual(exposureTabCount([item('a', 'WARN', 3)]), { n: 1, urgent: false })
  assert.deepEqual(exposureTabCount([]), { n: 0, urgent: false })
})

test('formatLastUsed: 날짜만 읽고, 없으면 기록 없음', () => {
  assert.equal(formatLastUsed('2026-12-03T10:20:30Z'), '2026년 12월 3일')
  assert.equal(formatLastUsed('2026-01-15'), '2026년 1월 15일')
  assert.equal(formatLastUsed(null), '사용 기록 없음')
  assert.equal(formatLastUsed('이상한 값'), '사용 기록 없음')
})

test('genHref: 직군, 시간, 실전 용도를 쿼리로 담고, 생성할 수 없는 시간은 뺀다', () => {
  assert.equal(genHref({ track: 'DEV', minutes: 40 }), '/console/tasks/new?track=DEV&minutes=40&usage=LIVE')
  assert.equal(genHref({ track: 'BIZ', minutes: 20 }), '/console/tasks/new?track=BIZ&minutes=20&usage=LIVE')
  assert.equal(genHref({ track: 'BIZ', minutes: 35 }), '/console/tasks/new?track=BIZ&usage=LIVE')
})

test('parseGenPrefill: genHref 가 만든 쿼리를 되읽고, 모르는 값은 버린다', () => {
  assert.deepEqual(parseGenPrefill('?track=BIZ&minutes=20&usage=LIVE'), { track: 'BIZ', minutes: 20, usage: 'LIVE' })
  assert.deepEqual(parseGenPrefill(genHref({ track: 'DEV', minutes: 60 }).split('?')[1]), { track: 'DEV', minutes: 60, usage: 'LIVE' })
  assert.deepEqual(parseGenPrefill('?track=ETC&minutes=45&usage=NO'), {})
  assert.deepEqual(parseGenPrefill(''), {})
})
