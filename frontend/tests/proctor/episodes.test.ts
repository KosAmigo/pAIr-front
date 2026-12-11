import { describe, expect, it } from './expect.ts'
import { compareRisk, episodesOf, isShortEpisode, riskOf, shouldAlert } from '../../src/pages/console/episodes.ts'
import type { EventReview, EventSource, EventType } from '../../src/consoleApi.ts'

const T0 = Date.parse('2026-12-11T00:00:00Z')
let nextId = 1
const ev = (
  participantId: number,
  atSec: number,
  durSec: number,
  type: EventType = 'NO_FACE',
  source: EventSource = 'PC_CAM',
  review: EventReview | null = null,
) => ({
  id: nextId++,
  participantId,
  type,
  source,
  startedAt: new Date(T0 + atSec * 1000).toISOString(),
  durationMs: durSec * 1000,
  review,
})

describe('episodesOf', () => {
  it('앞 이벤트가 끝나고 5초 안에 시작한 이벤트는 같은 묶음, 응시자가 다르면 다른 묶음', () => {
    const list = [ev(1, 0, 3), ev(1, 7, 2), ev(1, 20, 1), ev(2, 1, 1)]
    const eps = episodesOf(list)
    expect(eps.map((e) => e.events.length)).toEqual([2, 1, 1])
    expect(eps[0].key).toBe(list[0].id)
    expect(eps[0].endedAt).toBe(T0 + 9000)
  })

  it('판단하지 않은 카메라 이벤트만 open 으로 센다 (브라우저는 이력)', () => {
    const [ep] = episodesOf([ev(3, 0, 2, 'NO_FACE', 'PC_CAM', 'OK'), ev(3, 1, 1, 'TAB_HIDDEN', 'BROWSER'), ev(3, 2, 1)])
    expect(ep.camera.length).toBe(2)
    expect(ep.open).toBe(1)
  })
})

describe('shouldAlert', () => {
  it('짧은 고개 돌림 하나는 울리지 않는다', () => {
    expect(shouldAlert([ev(1, 0, 2, 'HEAD_TURN')])).toBe(false)
  })
  it('여러 사람·휴대폰, 30초 넘는 이벤트, 카메라+브라우저 겹침은 울린다', () => {
    expect(shouldAlert([ev(1, 0, 1, 'MULTI_FACE')])).toBe(true)
    expect(shouldAlert([ev(1, 0, 31)])).toBe(true)
    expect(shouldAlert([ev(1, 0, 2), ev(1, 1, 1, 'TAB_HIDDEN', 'BROWSER')])).toBe(true)
  })
  it('브라우저 이벤트만 있으면 판단 대상이 아니라 울리지 않는다', () => {
    expect(shouldAlert([ev(1, 0, 40, 'TAB_HIDDEN', 'BROWSER')])).toBe(false)
  })
})

describe('isShortEpisode', () => {
  it('알림 대상이 아니고 카메라 이벤트가 모두 8초 미만인 미판단 묶음만', () => {
    const [short] = episodesOf([ev(5, 0, 3, 'HEAD_TURN')])
    const [long] = episodesOf([ev(6, 0, 9)])
    const [done] = episodesOf([ev(7, 0, 2, 'NO_FACE', 'PC_CAM', 'OK')])
    expect(isShortEpisode(short)).toBe(true)
    expect(isShortEpisode(long)).toBe(false)
    expect(isShortEpisode(done)).toBe(false)
  })
})

describe('봐야 할 순서', () => {
  it('지금 일어나는 중 → 알림 대기 → 대기 많은 순 → 최근 순', () => {
    const list = [
      ev(10, 0, 2),
      ev(10, 60, 2),
      ev(11, 100, 2, 'MULTI_FACE'),
      ev(12, 290, 5),
      ev(13, 200, 2),
      ev(14, 0, 2, 'NO_FACE', 'PC_CAM', 'OK'),
    ]
    const eps = episodesOf(list)
    const now = T0 + 300_000
    const order = [10, 11, 12, 13, 14]
      .map((id) => riskOf(id, eps, now))
      .sort(compareRisk)
      .map((r) => r.participantId)
    expect(order).toEqual([12, 11, 10, 13, 14])
  })
})
