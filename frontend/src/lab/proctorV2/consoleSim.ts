// 콘솔 시제품용 가짜 회차: 응시자 수백 명에게 무작위 이상(카메라 지속형·브라우저 순간형)을 흘리고 사건·묶음으로 바꾼다.
// 워커 안에서 돈다. 100ms 틱 × 수백 명이라 응시자 상태는 워커 안에서만 직접 고친다(밖으로는 새 보기 객체만 내보낸다).
import { initialState, step, type IncidentState } from './incidents.ts'
import { BROWSER_LABELS, type BrowserKind } from './scenario.ts'
import { SPECS, episodesOf, shouldAlert } from './supervisor.ts'

export const TICK_MS = 100
export const EXAM_MS = 10 * 60 * 1000

/** 틱(100ms)마다 이상이 시작될 확률. 문제 응시자는 TROUBLE_FACTOR 배 */
const START_PROB: Record<string, number> = { no_face: 0.00025, gaze_away: 0.0005, head_turn: 0.0006, multi_face: 0.00003 }
const BROWSER_PROB = 0.0002
const TROUBLE_FACTOR = 6
const TROUBLE_RATIO = 0.05
const BROWSER_KINDS = Object.keys(BROWSER_LABELS) as BrowserKind[]

const SURNAMES = '김이박최정강조윤장임한오서신권황안송류홍'
const GIVEN = [
  '지원',
  '서연',
  '도윤',
  '하은',
  '민준',
  '유진',
  '서준',
  '지우',
  '예린',
  '현우',
  '수아',
  '태윤',
  '다은',
  '건우',
  '나연',
  '시우',
]

export interface ItemView {
  id: number
  label: string
  source: 'CAM' | 'BROWSER'
  startedAt: number
  endedAt: number | null
}

export interface EpisodeView {
  key: string
  startedAt: number
  open: boolean
  alerting: boolean
  /** 카메라 사건이 들어 있으면 판단 대상, 브라우저뿐이면 이력 */
  camera: boolean
  items: ItemView[]
}

export interface CandidateView {
  id: number
  name: string
  live: { label: string; startedAt: number } | null
  episodes: EpisodeView[]
  /** 지금 콘솔 기준 이벤트 수 (사건마다 1건, 묶지 않음) */
  events: number
  lastAt: number
}

interface SimCandidate {
  id: number
  name: string
  trouble: boolean
  until: Record<string, number>
  state: IncidentState
}

export interface SimWorld {
  t: number
  rate: number
  rand: () => number
  candidates: SimCandidate[]
}

/** 같은 seed 면 같은 회차가 나온다 (두 화면 비교·테스트용) */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let x = Math.imul(a ^ (a >>> 15), 1 | a)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

export function createWorld(n: number, seed: number, rate = 1): SimWorld {
  const rand = mulberry32(seed)
  const candidates = Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    name: `${SURNAMES[i % SURNAMES.length]}${GIVEN[Math.floor(i / SURNAMES.length) % GIVEN.length]}${i >= SURNAMES.length * GIVEN.length ? i : ''}`,
    trouble: rand() < TROUBLE_RATIO,
    until: {},
    state: initialState,
  }))
  return { t: 0, rate, rand, candidates }
}

/** 이상 길이: 대부분 짧아 기록 전(예고)에 끝나고, 일부만 길게 이어진다 */
function runLength(rand: () => number): number {
  return rand() < 0.7 ? 300 + rand() * 2200 : 3000 + rand() * 37_000
}

/** 한 틱 진행. 상태가 바뀐 응시자 id 를 돌려준다 */
export function tickWorld(w: SimWorld): number[] {
  w.t += TICK_MS
  const changed: number[] = []
  for (const c of w.candidates) {
    const factor = w.rate * (c.trouble ? TROUBLE_FACTOR : 1)
    const conditions: Record<string, boolean> = {}
    let anyOn = false
    for (const spec of SPECS) {
      if ((c.until[spec.kind] ?? 0) <= w.t && w.rand() < START_PROB[spec.kind] * factor) c.until[spec.kind] = w.t + runLength(w.rand)
      const on = (c.until[spec.kind] ?? 0) > w.t
      conditions[spec.kind] = on
      anyOn ||= on
    }
    const browser =
      w.rand() < BROWSER_PROB * factor
        ? [BROWSER_KINDS[Math.floor(w.rand() * BROWSER_KINDS.length)]].map((kind) => ({ kind, label: BROWSER_LABELS[kind] }))
        : []
    // 아무 일 없는 응시자는 건너뛴다 (대부분이 그렇다)
    if (!anyOn && browser.length === 0 && Object.keys(c.state.runs).length === 0) continue
    const next = step(c.state, SPECS, conditions, browser, w.t)
    if (next !== c.state) {
      c.state = next
      changed.push(c.id)
    }
  }
  return changed
}

export function viewOf(w: SimWorld, id: number): CandidateView {
  const c = w.candidates[id - 1]
  const incidents = c.state.incidents
  const live = incidents.find((i) => i.source === 'CAM' && i.endedAt === null) ?? null
  return {
    id: c.id,
    name: c.name,
    live: live && { label: live.label, startedAt: live.startedAt },
    events: incidents.length,
    lastAt: incidents.at(-1)?.startedAt ?? -1,
    episodes: episodesOf(c.id, incidents).map((e) => ({
      key: e.key,
      startedAt: e.startedAt,
      open: e.open,
      alerting: shouldAlert(e.incidents, w.t),
      camera: e.incidents.some((i) => i.source === 'CAM'),
      items: e.incidents.map((i) => ({ id: i.id, label: i.label, source: i.source, startedAt: i.startedAt, endedAt: i.endedAt })),
    })),
  }
}

/** 판단 대기 묶음 수 (카메라가 든 묶음 중 아직 판단하지 않은 것) */
export interface Judged {
  has(key: string): boolean
}

export function pendingOf(v: CandidateView, judged: Judged): number {
  let n = 0
  for (const e of v.episodes) if (e.camera && !judged.has(e.key)) n++
  return n
}

/** 봐야 할 순서: 기록 중(오래 이어진 순) → 판단 대기 많은 순 → 알림 묶음 있음 → 최근 순. 기록 중끼리는 시작 시각으로 줄 세워 갱신마다 자리가 흔들리지 않게 한다 */
export function rankIds(views: readonly CandidateView[], judged: Judged): number[] {
  const keyed = views.map((v) => ({
    id: v.id,
    live: v.live ? 1 : 0,
    liveSince: v.live?.startedAt ?? 0,
    pending: pendingOf(v, judged),
    alert: v.episodes.some((e) => e.alerting && !judged.has(e.key)) ? 1 : 0,
    lastAt: v.lastAt,
  }))
  keyed.sort(
    (a, b) =>
      b.live - a.live || a.liveSince - b.liveSince || b.pending - a.pending || b.alert - a.alert || b.lastAt - a.lastAt || a.id - b.id,
  )
  return keyed.map((k) => k.id)
}
