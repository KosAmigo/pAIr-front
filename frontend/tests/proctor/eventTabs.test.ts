import { describe, expect, it } from './expect.ts'
import { countByTab, inTab, isOpenEvent, nextTabByKey, tabOfEvent } from '../../src/pages/console/eventTabs.ts'
import type { EventReview, EventSource } from '../../src/consoleApi.ts'

const ev = (source: EventSource, review: EventReview | null = null) => ({ source, review })

describe('tabOfEvent', () => {
  it('출처별로 탭을 정한다', () => {
    expect(tabOfEvent(ev('BROWSER'))).toBe('browser')
    expect(tabOfEvent(ev('PC_CAM'))).toBe('webcam')
    expect(tabOfEvent(ev('PHONE_CAM'))).toBe('phone')
  })

  it('화면 공유·서버 이벤트는 출처 탭이 없다', () => {
    expect(tabOfEvent(ev('SCREEN'))).toBe('all')
    expect(tabOfEvent(ev('SERVER'))).toBe('all')
  })
})

describe('inTab', () => {
  it('전체는 모든 이벤트를, 출처 탭은 그 출처만 보여 준다', () => {
    expect(inTab(ev('SERVER'), 'all')).toBe(true)
    expect(inTab(ev('SERVER'), 'webcam')).toBe(false)
    expect(inTab(ev('PC_CAM'), 'webcam')).toBe(true)
    expect(inTab(ev('PC_CAM'), 'phone')).toBe(false)
  })
})

describe('isOpenEvent', () => {
  it('판정하지 않은 카메라 이벤트만 미확인이다', () => {
    expect(isOpenEvent(ev('PC_CAM'))).toBe(true)
    expect(isOpenEvent(ev('PHONE_CAM', 'OK'))).toBe(false)
    expect(isOpenEvent(ev('BROWSER'))).toBe(false)
  })
})

describe('countByTab', () => {
  it('탭별 개수와 미확인 수를 센다', () => {
    const c = countByTab([ev('BROWSER'), ev('BROWSER'), ev('PC_CAM'), ev('PC_CAM', 'SUSPECT'), ev('PHONE_CAM'), ev('SERVER'), ev('SCREEN')])
    expect(c.all).toEqual({ total: 7, open: 2 })
    expect(c.browser).toEqual({ total: 2, open: 0 })
    expect(c.webcam).toEqual({ total: 2, open: 1 })
    expect(c.phone).toEqual({ total: 1, open: 1 })
  })

  it('이벤트가 없으면 모두 0 이다', () => {
    expect(countByTab([]).phone).toEqual({ total: 0, open: 0 })
  })
})

describe('nextTabByKey', () => {
  it('좌우 키로 이동하고 끝에서 순환한다', () => {
    expect(nextTabByKey('all', 'ArrowRight')).toBe('browser')
    expect(nextTabByKey('phone', 'ArrowRight')).toBe('all')
    expect(nextTabByKey('all', 'ArrowLeft')).toBe('phone')
  })

  it('Home·End 는 양 끝으로 가고 다른 키는 무시한다', () => {
    expect(nextTabByKey('webcam', 'Home')).toBe('all')
    expect(nextTabByKey('webcam', 'End')).toBe('phone')
    expect(nextTabByKey('webcam', 'Enter')).toBeNull()
  })
})
