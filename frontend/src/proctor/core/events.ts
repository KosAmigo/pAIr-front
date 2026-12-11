// 규칙 엔진 경고 → 서버로 보내는 감독 이벤트.
// cam-proctor 규칙 이름(kind)을 백엔드 이벤트 유형(type)으로 바꾸는 표가 여기 하나에만 있다.
import type { ScreenEventType } from '../screen/screenContract.ts'
import type { Fired, FiredPhase } from './RuleEngine.ts'

/** 백엔드 proctor_events.type (명세 §1-7) */
export type ProctorEventType =
  | 'NO_FACE'
  | 'MULTI_FACE'
  | 'HEAD_TURN'
  | 'HEAD_DOWN'
  | 'GAZE_AWAY'
  | 'TORSO_SHIFT'
  | 'TORSO_TURN'
  | 'HAND_MISSING'
  | 'HAND_MOVED'
  | 'ARM_MOVE'
  | 'PHONE'
  | 'EXTRA_SCREEN'
  | 'BOOK'
  | 'PHONE_DISCONNECTED'
  // 서버 추론만 만드는 휴대폰 유형 (응시자 PC 는 보내지 않고 화면에만 띄운다)
  | 'HANDS_OUT'
  | 'HAND_OUT_ONE'
  | 'PHONE_MOVED'
  | 'TABLET'
  | 'NOTE'
  | 'SMARTWATCH'
  | BrowserEventType
  | ScreenEventType

/** 브라우저 이벤트 (anti-cheating 이탈 신호 + 외부 붙여넣기) */
export type BrowserEventType = 'TAB_HIDDEN' | 'WINDOW_BLUR' | 'MOUSE_LEAVE' | 'FULLSCREEN_EXIT' | 'PASTE'

export type CamSource = 'PC_CAM' | 'PHONE_CAM'
/** 서버로 보내는 감지 위치. 브라우저 이벤트는 사진을 붙이지 않는다 */
export type EventSource = CamSource | 'BROWSER' | 'SCREEN'

const KIND_TO_TYPE: Record<string, ProctorEventType> = {
  no_face: 'NO_FACE',
  multi_face: 'MULTI_FACE',
  head_turn: 'HEAD_TURN',
  head_down: 'HEAD_DOWN',
  gaze_away: 'GAZE_AWAY',
  torso_shift: 'TORSO_SHIFT',
  torso_turn: 'TORSO_TURN',
  hand_missing: 'HAND_MISSING',
  hand_moved: 'HAND_MOVED',
  arm_move: 'ARM_MOVE',
  phone_detected: 'PHONE',
  extra_screen: 'EXTRA_SCREEN',
  book_detected: 'BOOK',
  // 폰에서 감독 화면을 벗어남·연결 끊김·응답 없음은 모두 "휴대폰 캠 끊김"으로 본다
  phone_hidden: 'PHONE_DISCONNECTED',
  phone_disconnected: 'PHONE_DISCONNECTED',
  phone_stale: 'PHONE_DISCONNECTED',
}

export function eventTypeOf(kind: string): ProctorEventType | null {
  return KIND_TO_TYPE[kind] ?? null
}

/** 화면 표시와 전송에 쓰는 카메라 경고 1건. 시각은 epoch ms */
export interface CamViolation {
  id: string
  kind: string
  type: ProctorEventType
  source: EventSource
  message: string
  startedAt: number
  ts: number
  durationMs: number
  detail?: Record<string, number | string | boolean>
  /** JPEG data URL (전송 뒤에는 지워도 된다) */
  snapshot?: string
  /** 지속형 사건의 단계 (open → update… → close). 순간 이벤트(브라우저·화면 공유·끊김)는 없다 */
  phase?: FiredPhase
  /** 같은 사건의 open·update·close 를 잇는 열쇠 */
  incident?: string
}

let seq = 0

/**
 * 규칙 엔진 경고를 전송용 이벤트로. 규칙 엔진은 performance.now() 기준이라 epoch ms 로 바꾼다.
 * 서버 시각 보정(offsetMs)을 더해서, 응시자 PC 시계가 틀려도 서버 기준 시각으로 보낸다.
 */
export function toCamViolation(
  f: Omit<Fired, 'phase'> & { phase?: FiredPhase },
  source: CamSource,
  snapshot: string | undefined,
  detail?: CamViolation['detail'],
  serverOffsetMs = 0,
): CamViolation | null {
  const type = eventTypeOf(f.kind)
  if (!type) return null
  const offset = Date.now() - performance.now() + serverOffsetMs
  const ts = Math.round(f.ts + offset)
  return {
    id: `${source}-${ts}-${seq++}`,
    kind: f.kind,
    type,
    source,
    message: f.message,
    startedAt: Math.round(f.startedAt + offset),
    ts,
    durationMs: Math.round(f.durationMs),
    detail,
    snapshot,
    ...(f.phase ? { phase: f.phase, incident: `${source}:${f.kind}:${f.startedAt}` } : {}),
  }
}

const BROWSER_MESSAGES: Record<BrowserEventType, string> = {
  TAB_HIDDEN: '다른 탭으로 이동했습니다',
  WINDOW_BLUR: '다른 창으로 이동했습니다',
  MOUSE_LEAVE: '마우스가 시험 화면 밖으로 나갔습니다',
  FULLSCREEN_EXIT: '전체 화면을 나갔습니다',
  PASTE: '외부에서 붙여 넣었습니다',
}

/** 브라우저 이벤트를 전송용 이벤트로. occurredAt 은 응시자 PC 시각이라 서버 시각 보정을 더한다 */
export function toBrowserViolation(
  type: BrowserEventType,
  occurredAt: string,
  serverOffsetMs = 0,
  detail?: CamViolation['detail'],
): CamViolation {
  const ts = Math.round(Date.parse(occurredAt) + serverOffsetMs)
  return {
    id: `BROWSER-${ts}-${seq++}`,
    kind: type.toLowerCase(),
    type,
    source: 'BROWSER',
    message: BROWSER_MESSAGES[type],
    startedAt: ts,
    ts,
    durationMs: 0,
    detail,
  }
}

/** 영상 스트리밍을 했다면 썼을 양 (720p 기준 1.5Mbps 가정, 백엔드 결과 지표와 같은 값) */
export const VIDEO_BYTES_PER_SEC = (1.5 * 1_000_000) / 8

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`
  return `${(n / 1024 ** 3).toFixed(2)} GB`
}
