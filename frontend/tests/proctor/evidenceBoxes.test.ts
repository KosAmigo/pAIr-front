import { describe, expect, it } from './expect.ts'
import {
  BOX_MAX_GAP_MS,
  approxLabel,
  boxToRect,
  containedRect,
  parseDetailBoxes,
  pickBoxForFrame,
  type DetectionBox,
} from '../../src/pages/console/evidenceView.ts'

const box = (recvMs: number, over: Partial<DetectionBox> = {}): DetectionBox => ({
  recvMs,
  x0: 0.1,
  y0: 0.2,
  x1: 0.5,
  y1: 0.6,
  score: 0.9,
  ...over,
})

describe('pickBoxForFrame', () => {
  const start = 1_000_000
  it('사진 시각(시작+offset)에 가장 가까운 박스를 고르고, 임계값 안이면 선명(exact)', () => {
    const boxes = [box(start - 4000), box(start + 500), box(start + 2000)]
    expect(pickBoxForFrame(boxes, start, 0)).toEqual({ box: boxes[1], exact: true, deltaMs: 500 })
    expect(pickBoxForFrame(boxes, start, 2000)).toEqual({ box: boxes[2], exact: true, deltaMs: 0 })
    expect(pickBoxForFrame(boxes, start, -4000)).toEqual({ box: boxes[0], exact: true, deltaMs: 0 })
  })
  it('가장 가까워도 임계값보다 멀면 흐림(exact=false)으로 그 박스를 돌려준다 (검출 주기가 긴 모델)', () => {
    const boxes = [box(start)]
    expect(pickBoxForFrame(boxes, start, BOX_MAX_GAP_MS)?.exact).toBe(true)
    const far = pickBoxForFrame(boxes, start, BOX_MAX_GAP_MS + 1)
    expect(far?.exact).toBe(false)
    expect(far?.box).toEqual(boxes[0])
    expect(far?.deltaMs).toBe(-(BOX_MAX_GAP_MS + 1))
  })
  it('박스가 없거나 시작 시각을 모르면 null', () => {
    expect(pickBoxForFrame(undefined, start, 0)).toBeNull()
    expect(pickBoxForFrame([], start, 0)).toBeNull()
    expect(pickBoxForFrame([box(start)], undefined, 0)).toBeNull()
    expect(pickBoxForFrame([box(start)], Number.NaN, 0)).toBeNull()
  })
})

describe('approxLabel (흐린 박스 문구)', () => {
  it('박스가 사진보다 앞이면 N초 전, 뒤면 N초 후 검출', () => {
    expect(approxLabel(-4400)).toBe('약 4초 전 검출')
    expect(approxLabel(7600)).toBe('약 8초 후 검출')
  })
  it('1초 미만이면 1초로 올려 말한다', () => {
    expect(approxLabel(300)).toBe('약 1초 후 검출')
  })
})

describe('containedRect (object-contain 으로 그려진 사진 영역)', () => {
  it('가로로 긴 칸에 4:3 사진이면 좌우에 여백', () => {
    const r = containedRect(800, 300, 640, 480)
    expect(r.height).toBe(300)
    expect(r.width).toBe(400)
    expect(r.left).toBe(200)
    expect(r.top).toBe(0)
  })
  it('세로로 긴 칸이면 위아래에 여백', () => {
    const r = containedRect(400, 600, 640, 480)
    expect(r.width).toBe(400)
    expect(r.height).toBeCloseTo(300, 5)
    expect(r.top).toBe(150)
    expect(r.left).toBe(0)
  })
  it('사진 크기를 모르면(0) 칸 전체', () => {
    const r = containedRect(400, 300, 0, 0)
    expect(r).toEqual({ left: 0, top: 0, width: 400, height: 300 })
  })
})

describe('boxToRect', () => {
  it('0~1 비율을 사진 영역 픽셀로 바꾼다', () => {
    const r = boxToRect(box(0, { x0: 0.25, y0: 0.5, x1: 0.75, y1: 1 }), { left: 200, top: 10, width: 400, height: 300 })
    expect(r).toEqual({ left: 300, top: 160, width: 200, height: 150 })
  })
  it('범위를 벗어난 좌표와 뒤집힌 좌표는 0~1 안으로 맞춘다', () => {
    const r = boxToRect(box(0, { x0: 0.6, y0: -0.2, x1: 0.2, y1: 1.4 }), { left: 0, top: 0, width: 100, height: 100 })
    expect(r).toEqual({ left: 20, top: 0, width: 40, height: 100 })
  })
})

describe('parseDetailBoxes', () => {
  it('이벤트 detail(JSON 문자열)의 boxes 를 읽는다', () => {
    const detail = JSON.stringify({ label: 'tablet', boxes: [box(5), { recvMs: 6, x0: 0, y0: 0, x1: 1, y1: 1, score: 0.5 }] })
    expect(parseDetailBoxes(detail)).toHaveLength(2)
  })
  it('깨진 JSON·boxes 없음·형식이 틀린 항목은 버린다', () => {
    expect(parseDetailBoxes(null)).toEqual([])
    expect(parseDetailBoxes('not json')).toEqual([])
    expect(parseDetailBoxes('{"label":"tablet"}')).toEqual([])
    const detail = JSON.stringify({ boxes: [box(1), { recvMs: 'x' }, null, { recvMs: 2, x0: 0, y0: 0, x1: 1 }] })
    expect(parseDetailBoxes(detail)).toHaveLength(1)
  })
})
