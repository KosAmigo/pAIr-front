import assert from 'node:assert/strict'
import { test } from 'node:test'
import { vapidKeyBytes } from '../src/lib/vapidKey.ts'

test('URL-safe base64 공개 키를 원래 바이트로 풀어 준다(-, _ 는 +, / 로)', () => {
  const bytes = Uint8Array.from([0xfb, 0xff, 0xbf, 0x04, 0x00, 0x7e])
  const urlSafe = Buffer.from(bytes).toString('base64url')
  assert.match(urlSafe, /[-_]/)
  assert.deepEqual(vapidKeyBytes(urlSafe), bytes)
})

test('VAPID 공개 키처럼 65바이트(패딩 없는 base64)도 풀린다', () => {
  const key = Uint8Array.from({ length: 65 }, (_, i) => (i * 37) % 256)
  const decoded = vapidKeyBytes(Buffer.from(key).toString('base64url'))
  assert.equal(decoded.length, 65)
  assert.deepEqual(decoded, key)
})
