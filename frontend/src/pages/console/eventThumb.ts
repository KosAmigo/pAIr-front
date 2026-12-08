// 감독 패널 이벤트 카드의 오른쪽 썸네일: 무엇을 보여줄지 정하는 순수 로직 (화면 코드와 분리해 테스트한다)
import type { ClipFrameLike } from './evidenceView'

export type ThumbKind = 'snapshot' | 'deleted' | 'clip' | 'pending' | 'absent' | 'missing' | 'none'

/** 증거 구간은 이벤트 뒤 약 16초면 만들어진다. 이 시간이 지나도 0장이면 곧 생길 것으로 보지 않고 없다고 알린다 */
export const CLIP_WAIT_MS = 60_000

export type ThumbInput = {
  /** null 사진 없음, ok 있음, deleted 보관 기간이 지나 지움 */
  snapshot: 'ok' | 'deleted' | null
  snapshotMissing?: 'LIMIT_EXCEEDED' | 'UPLOAD_FAILED' | null
  /** 증거 구간 사진 장수 */
  clipCount: number
  /** 서버 추론 회차 여부 */
  serverVision?: boolean
  /** 카메라(웹캠·휴대폰) 이벤트 여부 */
  camera?: boolean
  /** 이벤트가 생긴 뒤 지난 시간(ms). 없으면 기다리는 중으로 본다 */
  eventAgeMs?: number
}

/**
 * 서버(추론 서버)가 감지한 카메라 이벤트는 클라이언트가 올린 단일 스냅샷이 원래 없다.
 * 백엔드는 이때도 snapshotMissing 을 UPLOAD_FAILED 로 주므로, 증거 구간 사진이 있으면 그쪽을 먼저 쓴다.
 * 서버 추론 회차는 사진이 이벤트를 연 뒤에 승격되므로, 아직 0장이어도 업로드 실패로 단정하지 않는다('pending').
 */
export function thumbKind(i: ThumbInput): ThumbKind {
  if (i.snapshot === 'ok') return 'snapshot'
  if (i.snapshot === 'deleted') return 'deleted'
  if (i.clipCount > 0) return 'clip'
  if (i.serverVision && i.camera && i.snapshotMissing !== 'LIMIT_EXCEEDED') {
    return i.eventAgeMs !== undefined && i.eventAgeMs > CLIP_WAIT_MS ? 'absent' : 'pending'
  }
  if (i.snapshotMissing) return 'missing'
  return 'none'
}

/**
 * 썸네일로 쓸 증거 구간 사진: 이벤트와 같은 출처(웹캠/휴대폰)에서 이벤트 시각(0초)에 가장 가까운 사진.
 * 같은 출처에 쓸 사진이 없으면 다른 출처 중 가장 가까운 것을 쓴다. 삭제된 사진은 제외.
 */
export function pickThumbFrame<T extends ClipFrameLike>(frames: T[], source: ClipFrameLike['source']): T | null {
  const nearest = (list: T[]): T | null => {
    let best: T | null = null
    for (const f of list) if (!f.deleted && (best === null || Math.abs(f.offsetMs) < Math.abs(best.offsetMs))) best = f
    return best
  }
  return nearest(frames.filter((f) => f.source === source)) ?? nearest(frames)
}
