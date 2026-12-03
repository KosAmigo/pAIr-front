import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isWindowSwitchKey, lockedCodes } from '../src/anti-cheating/core/BrowserEventDetector.ts'
import { isMacPlatform, sendKeyLabel } from '../src/lib/keys.ts'
import { CHAT_WRAP } from '../src/lib/chatWrap.ts'

test('Mac 판정은 userAgentData → platform → userAgent 순서', () => {
  assert.equal(isMacPlatform({ userAgentData: { platform: 'macOS' }, platform: 'Win32' }), true)
  assert.equal(isMacPlatform({ platform: 'MacIntel' }), true)
  assert.equal(isMacPlatform({ platform: 'Win32' }), false)
  assert.equal(isMacPlatform({ platform: 'Linux x86_64' }), false)
  assert.equal(isMacPlatform({ platform: '', userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' }), true)
  assert.equal(isMacPlatform({ platform: '', userAgent: 'Mozilla/5.0 (Windows NT 10.0)' }), false)
})

test('Mac 에서 Cmd 단독·Cmd+C/V 는 위반이 아니고, Cmd+Tab/W 는 Ctrl 과 같이 본다', () => {
  const key = (k, mods = {}) => ({ key: k, altKey: false, ctrlKey: false, metaKey: false, ...mods })
  assert.equal(isWindowSwitchKey(key('Meta', { metaKey: true }), true), false)
  assert.equal(isWindowSwitchKey(key('c', { metaKey: true }), true), false)
  assert.equal(isWindowSwitchKey(key('v', { metaKey: true }), true), false)
  assert.equal(isWindowSwitchKey(key('w', { metaKey: true }), true), true)
  assert.equal(isWindowSwitchKey(key('Tab', { metaKey: true }), true), true)
  // Windows 는 그대로: Win 키는 창 전환, metaKey 조합은 Ctrl 이 아니다
  assert.equal(isWindowSwitchKey(key('Meta', { metaKey: true }), false), true)
  assert.equal(isWindowSwitchKey(key('w', { metaKey: true }), false), false)
  assert.equal(isWindowSwitchKey(key('c', { ctrlKey: true }), false), false)
})

test('Mac 은 Meta 키를 Keyboard Lock 으로 잠그지 않는다', () => {
  assert.equal(lockedCodes(true).includes('MetaLeft'), false)
  assert.equal(lockedCodes(true).includes('MetaRight'), false)
  assert.equal(lockedCodes(false).includes('MetaLeft'), true)
})

test('보내기 단축키 글자는 Mac 에서 ⌘', () => {
  assert.equal(sendKeyLabel(true).short, '⌘+Enter')
  assert.equal(sendKeyLabel(false).short, 'Ctrl+Enter')
})

test('채팅 글 줄바꿈 클래스: 긴 단어도 영역 안에서 줄을 바꾼다', () => {
  for (const c of ['min-w-0', 'max-w-full', 'whitespace-pre-wrap', 'break-words', '[overflow-wrap:anywhere]']) {
    assert.ok(CHAT_WRAP.split(' ').includes(c), c)
  }
})
