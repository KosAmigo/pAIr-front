// 증거 구간 타임라인·보관 기간 표시용 순수 계산 (화면 컴포넌트는 EvidenceClip.tsx · RetentionBar.tsx).

const DAY_MS = 24 * 3600 * 1000
/** 백엔드 규칙: 삭제 예정 2일 전부터 연장할 수 있다 */
const EXTEND_WINDOW_DAYS = 2

export type RetentionLike = {
  expiresAt: string
  extensionsUsed: number
  maxExtensions: number
  extensionDays: number
  canExtend: boolean
}

export type RetentionNotice = {
  text: string
  usage: string
  daysLeft: number
  expired: boolean
  tone: 'neutral' | 'caution' | 'alert'
  /** 연장 버튼이 꺼져 있을 때 이유 (연장할 수 있으면 null) */
  extendHint: string | null
}

export function retentionNotice(r: RetentionLike, now: number, extendWindowDays = EXTEND_WINDOW_DAYS): RetentionNotice {
  const leftMs = Date.parse(r.expiresAt) - now
  const daysLeft = Math.max(0, Math.ceil(leftMs / DAY_MS))
  const expired = leftMs <= 0
  const usage = `연장 ${r.extensionsUsed}/${r.maxExtensions}회`
  if (expired) {
    return {
      text: '보관 기간이 지나 사진이 삭제되었습니다',
      usage,
      daysLeft: 0,
      expired,
      tone: 'alert',
      extendHint: '삭제 예정 시각이 지나 연장할 수 없습니다',
    }
  }
  const soon = leftMs <= extendWindowDays * DAY_MS
  let extendHint: string | null = null
  if (!r.canExtend) {
    extendHint =
      r.extensionsUsed >= r.maxExtensions
        ? `연장은 최대 ${r.maxExtensions}번까지 할 수 있습니다`
        : `삭제 예정 ${extendWindowDays}일 전부터 연장할 수 있습니다`
  }
  return { text: `사진이 ${daysLeft}일 뒤 삭제됩니다`, usage, daysLeft, expired, tone: soon ? 'caution' : 'neutral', extendHint }
}

/** 이벤트 시각 기준 오프셋 표시: -8.0초 / 0.0초 / +2.5초 */
export function offsetLabel(offsetMs: number): string {
  const sec = (offsetMs / 1000).toFixed(1)
  return offsetMs > 0 ? `+${sec}초` : `${sec}초`
}

export type ClipFrameLike = { id: number; source: 'PC_CAM' | 'PHONE_CAM'; offsetMs: number; sizeBytes: number; deleted: boolean }

/** 이벤트 시각(0초)에 가장 가까운 삭제되지 않은 사진. 사진 시각은 도착 시각이라 정확히 0 인 경우가 드물다 */
export function nearestToEvent<T extends ClipFrameLike>(frames: T[]): T | null {
  let best: T | null = null
  for (const f of frames) if (!f.deleted && (best === null || Math.abs(f.offsetMs) < Math.abs(best.offsetMs))) best = f
  return best
}

/** 구간 사진을 웹캠 줄과 휴대폰 줄로 나누고 시간순으로 정렬한다 */
export function splitBySource<T extends ClipFrameLike>(frames: T[]): { pc: T[]; phone: T[] } {
  const sorted = [...frames].sort((a, b) => a.offsetMs - b.offsetMs)
  return { pc: sorted.filter((f) => f.source === 'PC_CAM'), phone: sorted.filter((f) => f.source === 'PHONE_CAM') }
}

/** 이벤트 출처에 맞는 사진만. 휴대폰 캠 이벤트는 휴대폰 사진만 보여 준다(웹캠 사진은 그 이벤트의 증거가 아니다) */
export function framesForEvent<T extends ClipFrameLike>(frames: T[], eventSource: string | null | undefined): T[] {
  return eventSource === 'PHONE_CAM' ? frames.filter((f) => f.source === 'PHONE_CAM') : frames
}

// --- 검출 박스 오버레이 (추론 서버가 이벤트 detail.boxes 로 보낸 물체 테두리) ---

/** 추론 서버 계약: 좌표는 사진 크기에 대한 0~1 비율, recvMs 는 검출 프레임 시각(이벤트 startedAt 과 같은 시계) */
export type DetectionBox = { recvMs: number; x0: number; y0: number; x1: number; y1: number; score: number }
export type PixelRect = { left: number; top: number; width: number; height: number }

/** 사진 시각과 박스 시각이 이만큼 넘게 벌어지면 박스를 그리지 않는다 (OWLv2 는 몇 초 주기로만 검출) */
export const BOX_MAX_GAP_MS = 3000

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** 이벤트 detail(JSON 문자열)에서 boxes 를 읽는다. 깨진 값·형식이 틀린 항목은 버린다 */
export function parseDetailBoxes(detail: string | null | undefined): DetectionBox[] {
  if (!detail) return []
  let parsed: unknown
  try {
    parsed = JSON.parse(detail)
  } catch {
    return []
  }
  const raw = (parsed as { boxes?: unknown } | null)?.boxes
  if (!Array.isArray(raw)) return []
  const out: DetectionBox[] = []
  for (const b of raw) {
    if (b && typeof b === 'object') {
      const { recvMs, x0, y0, x1, y1, score } = b as Record<string, unknown>
      if (isNum(recvMs) && isNum(x0) && isNum(y0) && isNum(x1) && isNum(y1))
        out.push({ recvMs, x0, y0, x1, y1, score: isNum(score) ? score : 0 })
    }
  }
  return out
}

export type PickedBox = {
  box: DetectionBox
  /** true: 사진 시각에서 임계값 안(선명하게). false: 더 먼 박스를 참고용으로(흐리게) */
  exact: boolean
  /** 박스 시각 - 사진 시각(ms). 음수면 박스가 사진보다 앞 */
  deltaMs: number
}

/** 사진 시각(이벤트 시작 + offsetMs)에 가장 가까운 박스. 임계값보다 멀면 exact=false 로 그래도 돌려준다 */
export function pickBoxForFrame(
  boxes: DetectionBox[] | undefined,
  startedAtMs: number | undefined,
  offsetMs: number,
  maxGapMs = BOX_MAX_GAP_MS,
): PickedBox | null {
  if (!boxes || boxes.length === 0 || startedAtMs === undefined || !Number.isFinite(startedAtMs)) return null
  const t = startedAtMs + offsetMs
  let best: DetectionBox | null = null
  let bestGap = Infinity
  for (const b of boxes) {
    const gap = Math.abs(b.recvMs - t)
    if (gap < bestGap) {
      best = b
      bestGap = gap
    }
  }
  return best ? { box: best, exact: bestGap <= maxGapMs, deltaMs: best.recvMs - t } : null
}

/** 흐린 박스 라벨: 정확한 검출 시각이 아님을 알린다 */
export function approxLabel(deltaMs: number): string {
  const sec = Math.max(1, Math.round(Math.abs(deltaMs) / 1000))
  return `약 ${sec}초 ${deltaMs < 0 ? '전' : '후'} 검출`
}

/** object-fit: contain 으로 칸(containerW×H) 안에 그려진 사진(naturalW×H)의 실제 영역. 크기를 모르면 칸 전체 */
export function containedRect(containerW: number, containerH: number, naturalW: number, naturalH: number): PixelRect {
  if (!(naturalW > 0) || !(naturalH > 0) || !(containerW > 0) || !(containerH > 0))
    return { left: 0, top: 0, width: containerW, height: containerH }
  const scale = Math.min(containerW / naturalW, containerH / naturalH)
  const width = naturalW * scale
  const height = naturalH * scale
  return { left: (containerW - width) / 2, top: (containerH - height) / 2, width, height }
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/** 0~1 박스를 사진 영역(area) 안의 픽셀 사각형으로. 범위 밖·뒤집힌 좌표는 0~1 안으로 맞춘다 */
export function boxToRect(box: Pick<DetectionBox, 'x0' | 'y0' | 'x1' | 'y1'>, area: PixelRect): PixelRect {
  const xa = clamp01(Math.min(box.x0, box.x1))
  const xb = clamp01(Math.max(box.x0, box.x1))
  const ya = clamp01(Math.min(box.y0, box.y1))
  const yb = clamp01(Math.max(box.y0, box.y1))
  return {
    left: area.left + xa * area.width,
    top: area.top + ya * area.height,
    width: (xb - xa) * area.width,
    height: (yb - ya) * area.height,
  }
}

// --- 웹캠 얼굴·귀·어깨 오버레이 (추론 서버가 웹캠 이벤트 detail.faces / detail.shoulders 로 보낸 좌표) ---

export type EarPoint = { x: number; y: number }
/** 좌표는 0~1 비율, recvMs 는 검출 프레임 시각. 귀·각도는 모델이 못 내면 null (거짓 좌표를 만들지 않는다) */
export type FaceDet = {
  recvMs: number
  x0: number
  y0: number
  x1: number
  y1: number
  yaw: number | null
  pitch: number | null
  leftEar: EarPoint | null
  rightEar: EarPoint | null
}
export type ShoulderDet = { recvMs: number; cx: number; cy: number; width: number }

const numOrNull = (v: unknown): number | null => (isNum(v) ? v : null)
const earOrNull = (v: unknown): EarPoint | null => {
  if (!v || typeof v !== 'object') return null
  const { x, y } = v as Record<string, unknown>
  return isNum(x) && isNum(y) ? { x, y } : null
}

/** 서버 응답이나 detail 안의 faces 를 안전하게 읽는다. 형식이 틀린 항목은 버린다 */
export function sanitizeFaces(raw: unknown): FaceDet[] {
  if (!Array.isArray(raw)) return []
  const out: FaceDet[] = []
  for (const f of raw) {
    if (!f || typeof f !== 'object') continue
    const o = f as Record<string, unknown>
    if (isNum(o.recvMs) && isNum(o.x0) && isNum(o.y0) && isNum(o.x1) && isNum(o.y1))
      out.push({
        recvMs: o.recvMs,
        x0: o.x0,
        y0: o.y0,
        x1: o.x1,
        y1: o.y1,
        yaw: numOrNull(o.yaw),
        pitch: numOrNull(o.pitch),
        leftEar: earOrNull(o.leftEar),
        rightEar: earOrNull(o.rightEar),
      })
  }
  return out
}

export function sanitizeShoulders(raw: unknown): ShoulderDet[] {
  if (!Array.isArray(raw)) return []
  const out: ShoulderDet[] = []
  for (const s of raw) {
    if (!s || typeof s !== 'object') continue
    const { recvMs, cx, cy, width } = s as Record<string, unknown>
    if (isNum(recvMs) && isNum(cx) && isNum(cy) && isNum(width)) out.push({ recvMs, cx, cy, width })
  }
  return out
}

function detailField(detail: string | null | undefined, key: string): unknown {
  if (!detail) return undefined
  try {
    return (JSON.parse(detail) as Record<string, unknown> | null)?.[key]
  } catch {
    return undefined
  }
}

export const parseDetailFaces = (detail: string | null | undefined): FaceDet[] => sanitizeFaces(detailField(detail, 'faces'))
export const parseDetailShoulders = (detail: string | null | undefined): ShoulderDet[] =>
  sanitizeShoulders(detailField(detail, 'shoulders'))

export type PickedFaces = { faces: FaceDet[]; exact: boolean; deltaMs: number }
export type PickedShoulder = { shoulder: ShoulderDet; exact: boolean; deltaMs: number }

/** 시각이 사진에 가장 가까운 항목 하나(같은 recvMs 면 먼저 나온 것) */
function nearestByTime<T extends { recvMs: number }>(items: T[], t: number): { item: T; gap: number } | null {
  let best: T | null = null
  let bestGap = Infinity
  for (const it of items) {
    const gap = Math.abs(it.recvMs - t)
    if (gap < bestGap) {
      best = it
      bestGap = gap
    }
  }
  return best ? { item: best, gap: bestGap } : null
}

/** 사진 시각에 가장 가까운 프레임의 얼굴 전부(MULTI_FACE 는 한 프레임에 여러 개). 임계값보다 멀면 exact=false */
export function pickFacesForFrame(
  faces: FaceDet[] | undefined,
  startedAtMs: number | undefined,
  offsetMs: number,
  maxGapMs = BOX_MAX_GAP_MS,
): PickedFaces | null {
  if (!faces || faces.length === 0 || startedAtMs === undefined || !Number.isFinite(startedAtMs)) return null
  const t = startedAtMs + offsetMs
  const near = nearestByTime(faces, t)
  if (!near) return null
  const at = near.item.recvMs
  return { faces: faces.filter((f) => f.recvMs === at), exact: near.gap <= maxGapMs, deltaMs: at - t }
}

export function pickShoulderForFrame(
  shoulders: ShoulderDet[] | undefined,
  startedAtMs: number | undefined,
  offsetMs: number,
  maxGapMs = BOX_MAX_GAP_MS,
): PickedShoulder | null {
  if (!shoulders || shoulders.length === 0 || startedAtMs === undefined || !Number.isFinite(startedAtMs)) return null
  const t = startedAtMs + offsetMs
  const near = nearestByTime(shoulders, t)
  return near ? { shoulder: near.item, exact: near.gap <= maxGapMs, deltaMs: near.item.recvMs - t } : null
}

/** 고개 각도 문구. 좌우 방향은 모델마다 부호가 달라 단정하지 않고 크기만 말한다(+는 숙임). 1° 미만은 생략 */
export function headLabel(yaw: number | null, pitch: number | null): string {
  const parts: string[] = []
  if (yaw !== null && Math.abs(yaw) >= 1) parts.push(`좌우 ${Math.round(Math.abs(yaw))}°`)
  if (pitch !== null && Math.abs(pitch) >= 1) parts.push(`${pitch > 0 ? '숙임' : '들림'} ${Math.round(Math.abs(pitch))}°`)
  return parts.length === 0 ? '' : `고개 ${parts.join(' · ')}`
}

/** 어깨 중심에서 너비만큼의 수평선(사진 영역 픽셀). 양 끝은 사진 밖으로 나가지 않게 맞춘다 */
export function shoulderLine(s: ShoulderDet, area: PixelRect): { x0: number; x1: number; y: number } {
  const half = Math.abs(s.width) / 2
  return {
    x0: area.left + clamp01(s.cx - half) * area.width,
    x1: area.left + clamp01(s.cx + half) * area.width,
    y: area.top + clamp01(s.cy) * area.height,
  }
}

export function earPoint(p: EarPoint, area: PixelRect): { x: number; y: number } {
  return { x: area.left + clamp01(p.x) * area.width, y: area.top + clamp01(p.y) * area.height }
}

/** 귀 테두리 크기: 얼굴 박스 대비 비율 (귀는 얼굴 폭의 약 1/6, 높이의 약 1/3). 모델은 귀 중심 점만 주므로 크기는 얼굴 박스로 정한다 */
const EAR_WIDTH_RATIO = 0.18
const EAR_HEIGHT_RATIO = 0.34

/** 귀 중심 점 둘레의 테두리(사진 영역 픽셀). 사진 밖으로 나가지 않게 맞춘다 */
export function earRect(ear: EarPoint, face: Pick<FaceDet, 'x0' | 'y0' | 'x1' | 'y1'>, area: PixelRect): PixelRect {
  const width = Math.min(area.width, Math.abs(face.x1 - face.x0) * EAR_WIDTH_RATIO * area.width)
  const height = Math.min(area.height, Math.abs(face.y1 - face.y0) * EAR_HEIGHT_RATIO * area.height)
  const c = earPoint(ear, area)
  const left = Math.min(Math.max(c.x - width / 2, area.left), area.left + area.width - width)
  const top = Math.min(Math.max(c.y - height / 2, area.top), area.top + area.height - height)
  return { left, top, width, height }
}
