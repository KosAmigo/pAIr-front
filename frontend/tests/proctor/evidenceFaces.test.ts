import { describe, expect, it } from './expect.ts'
import {
  parseDetailFaces,
  parseDetailShoulders,
  pickFacesForFrame,
  pickShoulderForFrame,
  headLabel,
  shoulderLine,
  earPoint,
  sanitizeFaces,
  type FaceDet,
  type ShoulderDet,
} from '../../src/pages/console/evidenceView.ts'

const face = (recvMs: number, over: Partial<FaceDet> = {}): FaceDet => ({
  recvMs,
  x0: 0.3,
  y0: 0.2,
  x1: 0.6,
  y1: 0.7,
  yaw: null,
  pitch: null,
  leftEar: null,
  rightEar: null,
  ...over,
})
const shoulder = (recvMs: number, over: Partial<ShoulderDet> = {}): ShoulderDet => ({ recvMs, cx: 0.5, cy: 0.8, width: 0.4, ...over })

describe('pickFacesForFrame (그 프레임의 얼굴 전부)', () => {
  const start = 1_000_000
  it('사진 시각에 가장 가까운 recvMs 의 얼굴을 모두 돌려준다 (MULTI_FACE)', () => {
    const a = face(start - 3000)
    const b1 = face(start + 400, { x0: 0.1 })
    const b2 = face(start + 400, { x0: 0.7 })
    const got = pickFacesForFrame([a, b1, b2], start, 0)
    expect(got?.faces).toEqual([b1, b2])
    expect(got?.exact).toBe(true)
    expect(got?.deltaMs).toBe(400)
  })
  it('임계값보다 멀면 흐림(exact=false)으로 가장 가까운 프레임을 돌려준다', () => {
    const got = pickFacesForFrame([face(1000)], 1000, 5000)
    expect(got?.exact).toBe(false)
    expect(got?.faces).toHaveLength(1)
    expect(got?.deltaMs).toBe(-5000)
  })
  it('얼굴이 없거나 시작 시각을 모르면 null', () => {
    expect(pickFacesForFrame(undefined, start, 0)).toBeNull()
    expect(pickFacesForFrame([], start, 0)).toBeNull()
    expect(pickFacesForFrame([face(start)], undefined, 0)).toBeNull()
    expect(pickFacesForFrame([face(start)], Number.NaN, 0)).toBeNull()
  })
})

describe('pickShoulderForFrame', () => {
  it('사진 시각에 가장 가까운 어깨 값을 고른다', () => {
    const s = [shoulder(100), shoulder(5000, { cy: 0.9 })]
    expect(pickShoulderForFrame(s, 0, 4000)?.shoulder).toEqual(s[1])
    expect(pickShoulderForFrame(s, 0, 4000)?.exact).toBe(true)
  })
  it('멀면 흐림, 없으면 null', () => {
    expect(pickShoulderForFrame([shoulder(0)], 0, 9000)?.exact).toBe(false)
    expect(pickShoulderForFrame([], 0, 0)).toBeNull()
    expect(pickShoulderForFrame(undefined, 0, 0)).toBeNull()
  })
})

describe('parseDetailFaces / parseDetailShoulders / sanitizeFaces', () => {
  it('이벤트 detail(JSON 문자열)에서 faces·shoulders 를 읽는다', () => {
    const detail = JSON.stringify({
      faces: [{ recvMs: 1, x0: 0.1, y0: 0.1, x1: 0.5, y1: 0.5, yaw: 30, pitch: -5, leftEar: { x: 0.2, y: 0.3 }, rightEar: null }],
      shoulders: [{ recvMs: 2, cx: 0.5, cy: 0.9, width: 0.5 }],
    })
    const f = parseDetailFaces(detail)
    expect(f).toHaveLength(1)
    expect(f[0].yaw).toBe(30)
    expect(f[0].leftEar).toEqual({ x: 0.2, y: 0.3 })
    expect(f[0].rightEar).toBeNull()
    expect(parseDetailShoulders(detail)).toHaveLength(1)
  })
  it('깨진 값·없는 필드는 버리거나 null 로 둔다', () => {
    expect(parseDetailFaces(null)).toEqual([])
    expect(parseDetailFaces('not json')).toEqual([])
    expect(parseDetailShoulders('{"faces":[]}')).toEqual([])
    const raw = [{ recvMs: 1, x0: 0, y0: 0, x1: 1, y1: 1 }, { recvMs: 'x' }, null, { recvMs: 2, x0: 0, y0: 0, x1: 1 }]
    const got = sanitizeFaces(raw)
    expect(got).toHaveLength(1)
    expect(got[0].yaw).toBeNull()
    expect(got[0].leftEar).toBeNull()
  })
  it('귀 좌표가 숫자가 아니면 null (거짓 좌표를 만들지 않는다)', () => {
    const got = sanitizeFaces([{ recvMs: 1, x0: 0, y0: 0, x1: 1, y1: 1, leftEar: { x: 'a', y: 0.1 }, rightEar: { x: 0.9, y: 0.2 } }])
    expect(got[0].leftEar).toBeNull()
    expect(got[0].rightEar).toEqual({ x: 0.9, y: 0.2 })
  })
  it('배열이 아니면 빈 배열', () => {
    expect(sanitizeFaces(undefined)).toEqual([])
    expect(sanitizeFaces({})).toEqual([])
  })
})

describe('headLabel (고개 각도 문구)', () => {
  it('좌우 회전과 상하 기울기를 도(°)로 말한다 (좌우 방향은 단정하지 않는다)', () => {
    expect(headLabel(32.4, null)).toBe('고개 좌우 32°')
    expect(headLabel(-32.4, null)).toBe('고개 좌우 32°')
    expect(headLabel(null, 12)).toBe('고개 숙임 12°')
    expect(headLabel(null, -15)).toBe('고개 들림 15°')
    expect(headLabel(20, 10)).toBe('고개 좌우 20° · 숙임 10°')
  })
  it('둘 다 없거나 1° 미만이면 빈 문자열', () => {
    expect(headLabel(null, null)).toBe('')
    expect(headLabel(0.3, 0.2)).toBe('')
  })
})

describe('shoulderLine / earPoint (사진 영역 픽셀 환산)', () => {
  const area = { left: 100, top: 10, width: 400, height: 300 }
  it('어깨 중심에서 너비만큼의 수평선', () => {
    expect(shoulderLine(shoulder(0, { cx: 0.5, cy: 0.5, width: 0.5 }), area)).toEqual({ x0: 200, x1: 400, y: 160 })
  })
  it('양 끝이 사진 밖으로 나가면 0~1 안으로 맞춘다', () => {
    const l = shoulderLine(shoulder(0, { cx: 0.9, cy: 1.2, width: 0.6 }), area)
    expect(l.x1).toBe(500)
    expect(l.y).toBe(310)
  })
  it('귀 점 좌표', () => {
    expect(earPoint({ x: 0.25, y: 0.5 }, area)).toEqual({ x: 200, y: 160 })
  })
})
