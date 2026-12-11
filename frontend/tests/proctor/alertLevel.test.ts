import { describe, expect, it } from './expect.ts'
import { ALERT_WINDOW_MS, summarizeAlerts } from '../../src/proctor/core/alertLevel.ts'

const NOW = 1_000_000_000
const ev = (type: string, ageMs = 0) => ({ type, ts: NOW - ageMs }) as never

describe('summarizeAlerts', () => {
  it('기록이 없으면 초록', () => {
    expect(summarizeAlerts([], NOW)).toEqual({ level: 'green', count: 0 })
  })
  it('1~2건은 노랑, 3건부터 빨강', () => {
    expect(summarizeAlerts([ev('HEAD_TURN'), ev('NO_FACE')], NOW).level).toBe('yellow')
    expect(summarizeAlerts([ev('HEAD_TURN'), ev('NO_FACE'), ev('GAZE_AWAY')], NOW)).toEqual({ level: 'red', count: 3 })
  })
  it('PHONE·MULTI_FACE 는 1건이어도 빨강', () => {
    expect(summarizeAlerts([ev('PHONE')], NOW).level).toBe('red')
    expect(summarizeAlerts([ev('MULTI_FACE')], NOW).level).toBe('red')
  })
  it('5분이 지난 기록은 세지 않아 색이 내려간다', () => {
    const old = ev('PHONE', ALERT_WINDOW_MS + 1)
    expect(summarizeAlerts([old], NOW)).toEqual({ level: 'green', count: 0 })
    expect(summarizeAlerts([ev('HEAD_TURN'), old], NOW)).toEqual({ level: 'yellow', count: 1 })
  })
})
