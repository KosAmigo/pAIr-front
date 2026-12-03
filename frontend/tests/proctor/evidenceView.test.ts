import { describe, expect, it } from './expect.ts'
import { offsetLabel, retentionNotice, splitBySource, type RetentionLike } from '../../src/pages/console/evidenceView.ts'

const DAY = 24 * 3600 * 1000
const base: RetentionLike = { expiresAt: '2026-12-10T00:00:00Z', extensionsUsed: 0, maxExtensions: 2, extensionDays: 7, canExtend: false }
const at = (iso: string) => Date.parse(iso)

describe('retentionNotice', () => {
  it('삭제까지 여유가 있으면 남은 날짜를 보여 주고 연장은 아직 못 한다', () => {
    const n = retentionNotice(base, at('2026-12-01T00:00:00Z'))
    expect(n.daysLeft).toBe(9)
    expect(n.tone).toBe('neutral')
    expect(n.text).toContain('9일 뒤 삭제')
    expect(n.extendHint).toContain('2일 전부터')
  })
  it('삭제 2일 이내면 경고 톤, 연장 가능하면 연장 안내', () => {
    const n = retentionNotice({ ...base, canExtend: true }, at('2026-12-08T12:00:00Z'))
    expect(n.tone).toBe('caution')
    expect(n.extendHint).toBeNull()
  })
  it('연장을 다 썼으면 더 못 한다고 알린다', () => {
    const n = retentionNotice({ ...base, extensionsUsed: 2, canExtend: false }, at('2026-12-09T00:00:00Z'))
    expect(n.extendHint).toContain('최대 2번')
  })
  it('삭제 시각이 지났으면 삭제됨으로 표시', () => {
    const n = retentionNotice(base, at('2026-12-10T00:00:00Z') + DAY)
    expect(n.expired).toBe(true)
    expect(n.text).toContain('삭제')
  })
  it('연장 횟수를 함께 보여 준다', () => {
    expect(retentionNotice({ ...base, extensionsUsed: 1 }, at('2026-12-01T00:00:00Z')).usage).toBe('연장 1/2회')
  })
})

describe('offsetLabel', () => {
  it('이벤트 앞은 -, 뒤는 + 로 초 단위', () => {
    expect(offsetLabel(-8000)).toBe('-8.0초')
    expect(offsetLabel(0)).toBe('0.0초')
    expect(offsetLabel(2500)).toBe('+2.5초')
  })
})

describe('splitBySource', () => {
  it('웹캠·휴대폰 줄로 나누고 시간순으로 정렬한다', () => {
    const r = splitBySource([
      { id: 3, source: 'PHONE_CAM', offsetMs: 1000, sizeBytes: 1, deleted: false },
      { id: 1, source: 'PC_CAM', offsetMs: 2000, sizeBytes: 1, deleted: false },
      { id: 2, source: 'PC_CAM', offsetMs: -3000, sizeBytes: 1, deleted: false },
    ])
    expect(r.pc.map((f) => f.id)).toEqual([2, 1])
    expect(r.phone.map((f) => f.id)).toEqual([3])
  })
})

import { framesForEvent } from '../../src/pages/console/evidenceView.ts'

describe('framesForEvent', () => {
  const frames = [
    { id: 1, source: 'PC_CAM' as const, offsetMs: 0, sizeBytes: 1, deleted: false },
    { id: 2, source: 'PHONE_CAM' as const, offsetMs: 500, sizeBytes: 1, deleted: false },
  ]
  it('휴대폰 캠 이벤트는 휴대폰 사진만 남긴다 (0초에 더 가까운 웹캠 사진이 있어도)', () => {
    expect(framesForEvent(frames, 'PHONE_CAM').map((f) => f.id)).toEqual([2])
  })
  it('휴대폰 캠이 아닌 이벤트는 사진을 그대로 둔다', () => {
    expect(framesForEvent(frames, 'PC_CAM').map((f) => f.id)).toEqual([1, 2])
    expect(framesForEvent(frames, 'BROWSER').map((f) => f.id)).toEqual([1, 2])
    expect(framesForEvent(frames, undefined).map((f) => f.id)).toEqual([1, 2])
  })
})

import { earRect, nearestToEvent } from '../../src/pages/console/evidenceView.ts'

describe('earRect', () => {
  const area = { left: 10, top: 20, width: 400, height: 300 }
  const face = { x0: 0.3, y0: 0.2, x1: 0.7, y1: 0.7 }

  it('귀 중심 점을 가운데로 얼굴 박스 크기에 비례한 테두리를 만든다', () => {
    const r = earRect({ x: 0.3, y: 0.45 }, face, area)
    expect(r.width).toBeCloseTo(0.4 * 0.18 * 400)
    expect(r.height).toBeCloseTo(0.5 * 0.34 * 300)
    expect(r.left + r.width / 2).toBeCloseTo(10 + 0.3 * 400)
    expect(r.top + r.height / 2).toBeCloseTo(20 + 0.45 * 300)
  })

  it('사진 가장자리의 귀는 테두리가 사진 밖으로 나가지 않게 맞춘다', () => {
    const r = earRect({ x: 0.0, y: 0.0 }, face, area)
    expect(r.left).toBeGreaterThanOrEqual(area.left)
    expect(r.top).toBeGreaterThanOrEqual(area.top)
    const far = earRect({ x: 1, y: 1 }, face, area)
    expect(far.left + far.width).toBeLessThanOrEqual(area.left + area.width)
    expect(far.top + far.height).toBeLessThanOrEqual(area.top + area.height)
  })
})

describe('nearestToEvent', () => {
  it('이벤트 시각(0)에 가장 가까운 삭제되지 않은 사진을 고른다', () => {
    const f = (id: number, offsetMs: number, deleted = false) => ({ id, source: 'PC_CAM' as const, offsetMs, sizeBytes: 1, deleted })
    expect(nearestToEvent([f(1, -8000), f(2, -400), f(3, 1200)])?.id).toBe(2)
    expect(nearestToEvent([f(1, -100, true), f(2, 3000)])?.id).toBe(2)
    expect(nearestToEvent([])).toBeNull()
  })
})
