import { describe, expect, it } from './expect.ts'
import { CLIP_WAIT_MS, pickThumbFrame, thumbKind } from '../../src/pages/console/eventThumb.ts'

describe('thumbKind', () => {
  it('단일 스냅샷이 있으면 스냅샷을 쓴다', () => {
    expect(thumbKind({ snapshot: 'ok', snapshotMissing: null, clipCount: 22 })).toBe('snapshot')
  })

  it('보관 기간이 지나 지운 스냅샷은 삭제 표시를 쓴다', () => {
    expect(thumbKind({ snapshot: 'deleted', snapshotMissing: null, clipCount: 0 })).toBe('deleted')
  })

  it('스냅샷이 없어도 증거 구간 사진이 있으면 업로드 실패 문구 대신 증거 구간 썸네일을 쓴다', () => {
    expect(thumbKind({ snapshot: null, snapshotMissing: 'UPLOAD_FAILED', clipCount: 22 })).toBe('clip')
    expect(thumbKind({ snapshot: null, snapshotMissing: 'LIMIT_EXCEEDED', clipCount: 1 })).toBe('clip')
  })

  it('증거 구간도 스냅샷도 없을 때만 기존 사유 문구를 쓴다', () => {
    expect(thumbKind({ snapshot: null, snapshotMissing: 'UPLOAD_FAILED', clipCount: 0 })).toBe('missing')
    expect(thumbKind({ snapshot: null, snapshotMissing: 'LIMIT_EXCEEDED', clipCount: 0 })).toBe('missing')
  })

  it('서버 추론 회차의 카메라 이벤트는 사진이 승격되기 전에도 업로드 실패로 보이지 않는다', () => {
    expect(thumbKind({ snapshot: null, snapshotMissing: 'UPLOAD_FAILED', clipCount: 0, serverVision: true, camera: true })).toBe('pending')
  })

  it('이벤트가 생긴 지 1분이 안 됐으면 사진이 없어도 준비 중이다', () => {
    const base = { snapshot: null, snapshotMissing: null, clipCount: 0, serverVision: true, camera: true } as const
    expect(thumbKind({ ...base, eventAgeMs: 0 })).toBe('pending')
    expect(thumbKind({ ...base, eventAgeMs: CLIP_WAIT_MS })).toBe('pending')
  })

  it('1분이 지나도 증거 구간이 없으면 준비 중 대신 없음으로 본다', () => {
    const base = { snapshot: null, snapshotMissing: 'UPLOAD_FAILED', clipCount: 0, serverVision: true, camera: true } as const
    expect(thumbKind({ ...base, eventAgeMs: CLIP_WAIT_MS + 1 })).toBe('absent')
  })

  it('1분이 지나도 사진이 생겼다면 증거 구간 썸네일을 쓴다', () => {
    expect(thumbKind({ snapshot: null, clipCount: 12, serverVision: true, camera: true, eventAgeMs: CLIP_WAIT_MS * 10 })).toBe('clip')
  })

  it('서버 추론 회차라도 상한 초과 사유와 브라우저 이벤트는 기존대로 둔다', () => {
    expect(thumbKind({ snapshot: null, snapshotMissing: 'LIMIT_EXCEEDED', clipCount: 0, serverVision: true, camera: true })).toBe('missing')
    expect(thumbKind({ snapshot: null, snapshotMissing: null, clipCount: 0, serverVision: true, camera: false })).toBe('none')
  })

  it('사유도 없으면(브라우저 이벤트 등) 아무것도 그리지 않는다', () => {
    expect(thumbKind({ snapshot: null, snapshotMissing: null, clipCount: 0 })).toBe('none')
    expect(thumbKind({ snapshot: null, clipCount: 0 })).toBe('none')
  })
})

describe('pickThumbFrame', () => {
  const f = (id: number, source: 'PC_CAM' | 'PHONE_CAM', offsetMs: number, deleted = false) => ({
    id,
    source,
    offsetMs,
    sizeBytes: 1000,
    deleted,
  })

  it('이벤트 시각(0초)에 가장 가까운 사진을 고른다', () => {
    const frames = [f(1, 'PC_CAM', -3000), f(2, 'PC_CAM', 1000), f(3, 'PC_CAM', 4000)]
    expect(pickThumbFrame(frames, 'PC_CAM')?.id).toBe(2)
  })

  it('이벤트와 같은 출처의 사진을 우선한다', () => {
    const frames = [f(1, 'PC_CAM', 0), f(2, 'PHONE_CAM', 2000)]
    expect(pickThumbFrame(frames, 'PHONE_CAM')?.id).toBe(2)
    expect(pickThumbFrame(frames, 'PC_CAM')?.id).toBe(1)
  })

  it('같은 출처 사진이 없으면 다른 출처 중 가장 가까운 것을 쓴다', () => {
    const frames = [f(1, 'PC_CAM', -2000), f(2, 'PC_CAM', 500)]
    expect(pickThumbFrame(frames, 'PHONE_CAM')?.id).toBe(2)
  })

  it('삭제된 사진은 고르지 않는다', () => {
    const frames = [f(1, 'PC_CAM', 0, true), f(2, 'PC_CAM', 3000)]
    expect(pickThumbFrame(frames, 'PC_CAM')?.id).toBe(2)
  })

  it('쓸 수 있는 사진이 없으면 null', () => {
    expect(pickThumbFrame([], 'PC_CAM')).toBeNull()
    expect(pickThumbFrame([f(1, 'PC_CAM', 0, true)], 'PC_CAM')).toBeNull()
  })
})
