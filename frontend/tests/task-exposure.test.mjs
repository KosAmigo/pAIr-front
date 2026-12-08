import assert from 'node:assert/strict'
import { test } from 'node:test'
import { exposureBadgeOf, exposureLevelOf, exposureTip, hasHighInSlots, parseGenPrefill } from '../src/data/taskExposure.ts'

test('exposureLevelOf: WARN 과 HIGH 만 배지가 된다, LOW 와 빈 칸은 표시 없음', () => {
  assert.equal(exposureLevelOf({ exposure: 'WARN' }), 'WARN')
  assert.equal(exposureLevelOf({ exposure: 'HIGH' }), 'HIGH')
  assert.equal(exposureLevelOf({ exposure: 'LOW' }), null)
  assert.equal(exposureLevelOf({}), null)
  assert.equal(exposureLevelOf({ exposure: null }), null)
  assert.equal(exposureLevelOf({ exposure: 'SOMETHING_NEW' }), null)
})

test('exposureBadgeOf: 글자와 올렸을 때 말', () => {
  assert.deepEqual(exposureBadgeOf({ exposure: 'WARN', exposureCompanies: 3 }), {
    level: 'WARN',
    label: '노출 많음',
    tip: '3개 회사가 사용',
  })
  assert.deepEqual(exposureBadgeOf({ exposure: 'HIGH', exposureCompanies: 7 }), {
    level: 'HIGH',
    label: '교체 필요',
    tip: '7개 회사가 사용',
  })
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

test('parseGenPrefill: 주소 쿼리를 읽고, 모르는 값은 버린다', () => {
  assert.deepEqual(parseGenPrefill('?track=BIZ&minutes=20&usage=LIVE'), { track: 'BIZ', minutes: 20, usage: 'LIVE' })
  assert.deepEqual(parseGenPrefill('?track=ETC&minutes=45&usage=NO'), {})
  assert.deepEqual(parseGenPrefill(''), {})
})
