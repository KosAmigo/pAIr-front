import assert from 'node:assert/strict'
import test from 'node:test'
import { badgeText, bellLabel, internalLink, normalizeList, relativeTime } from '../src/data/notificationView.ts'

test('배지는 9 를 넘으면 9+ 로 줄여 폭이 흔들리지 않는다', () => {
  assert.deepEqual([1, 9, 10, 25, 120].map(badgeText), ['1', '9', '9+', '9+', '9+'])
})

test('종 버튼 이름에 안 읽은 수가 들어간다', () => {
  assert.equal(bellLabel(3), '알림, 안 읽은 3개')
  assert.equal(bellLabel(0), '알림, 안 읽은 0개')
  assert.equal(bellLabel(-2), '알림, 안 읽은 0개')
})

test('상대 시각: 방금·분·시간·일, 일주일이 넘으면 날짜', () => {
  const now = Date.parse('2026-12-03T12:00:00Z')
  const ago = (s) => new Date(now - s * 1000).toISOString()
  assert.equal(relativeTime(ago(5), now), '방금 전')
  assert.equal(relativeTime(ago(60), now), '1분 전')
  assert.equal(relativeTime(ago(59 * 60), now), '59분 전')
  assert.equal(relativeTime(ago(3600), now), '1시간 전')
  assert.equal(relativeTime(ago(2 * 86400), now), '2일 전')
  assert.match(relativeTime(ago(10 * 86400), now), /^\d{4}-\d{2}-\d{2}$/)
  assert.equal(relativeTime('날짜아님', now), '')
  assert.equal(relativeTime(new Date(now + 5000).toISOString(), now), '방금 전') // 시계가 어긋나도 음수가 나오지 않는다
})

test('앱 안 경로만 이동 대상이 된다', () => {
  assert.equal(internalLink('/console/sessions/7'), '/console/sessions/7')
  for (const bad of [null, undefined, '', 'https://evil.test', '//evil.test', 'javascript:alert(1)']) assert.equal(internalLink(bad), null)
})

test('서버가 이상한 값을 줘도 빈 목록으로 다룬다', () => {
  assert.deepEqual(normalizeList(undefined), { items: [], unreadCount: 0 })
  assert.deepEqual(normalizeList([]), { items: [], unreadCount: 0 })
  assert.deepEqual(normalizeList({ items: [{ id: 1 }], unreadCount: 2 }), { items: [{ id: 1 }], unreadCount: 2 })
})
