import { describe, expect, it } from './expect.ts'
import { AUTO_RELOAD_COOLDOWN_MS, isLiveExamPath, shouldAutoReload } from '../../src/chunkReload.ts'

describe('isLiveExamPath', () => {
  it('응시·연습·휴대폰 캠 화면은 입력 손실 위험이 있는 경로다', () => {
    expect(isLiveExamPath('/exam/12')).toBe(true)
    expect(isLiveExamPath('/exam/12/')).toBe(true)
    expect(isLiveExamPath('/practice')).toBe(true)
    expect(isLiveExamPath('/proctor/phone')).toBe(true)
    expect(isLiveExamPath('/exam/new')).toBe(true)
  })

  it('콘솔·홈·응시 종료 화면은 자동 새로고침해도 된다', () => {
    expect(isLiveExamPath('/')).toBe(false)
    expect(isLiveExamPath('/console/sessions')).toBe(false)
    expect(isLiveExamPath('/console/sessions/3/attempts/9')).toBe(false)
    expect(isLiveExamPath('/exam/12/submitted')).toBe(false)
  })
})

describe('shouldAutoReload', () => {
  const NOW = 1_000_000

  it('처음 실패한 일반 화면은 자동 새로고침한다', () => {
    expect(shouldAutoReload({ pathname: '/console/sessions', now: NOW, lastReloadAt: null })).toBe(true)
  })

  it('응시 화면에서는 자동 새로고침하지 않는다', () => {
    expect(shouldAutoReload({ pathname: '/exam/12', now: NOW, lastReloadAt: null })).toBe(false)
  })

  it('방금 새로고침했는데 또 실패하면 반복하지 않는다', () => {
    expect(shouldAutoReload({ pathname: '/console', now: NOW, lastReloadAt: NOW - 1000 })).toBe(false)
    expect(shouldAutoReload({ pathname: '/console', now: NOW, lastReloadAt: NOW - AUTO_RELOAD_COOLDOWN_MS + 1 })).toBe(false)
  })

  it('쿨다운이 지나면 다시 허용한다', () => {
    expect(shouldAutoReload({ pathname: '/console', now: NOW, lastReloadAt: NOW - AUTO_RELOAD_COOLDOWN_MS })).toBe(true)
  })

  it('기록된 시각이 미래이거나 깨져 있으면 반복 방지를 위해 허용하지 않는다', () => {
    expect(shouldAutoReload({ pathname: '/console', now: NOW, lastReloadAt: NOW + 5000 })).toBe(false)
    expect(shouldAutoReload({ pathname: '/console', now: NOW, lastReloadAt: Number.NaN })).toBe(false)
  })
})
