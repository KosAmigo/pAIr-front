// 감독관 화면 시제품의 데이터: 응시자 여러 명의 가짜 신호를 지금 방식(경고)과 대안(사건·묶음)으로 동시에 돌린다.
import { RuleEngine } from '../../proctor/core/RuleEngine.ts'
import { PC_RULES } from '../../proctor/core/pcRules.ts'
import { initialState, step, type CamSpec, type Incident, type IncidentState } from './incidents.ts'
import { BROWSER_LABELS, type BrowserKind } from './scenario.ts'

const KINDS = ['no_face', 'head_turn', 'gaze_away', 'multi_face'] as const
type Kind = (typeof KINDS)[number]
const RULES = PC_RULES.filter((r) => (KINDS as readonly string[]).includes(r.kind))
export const SPECS: CamSpec[] = RULES.map((r) => ({ kind: r.kind, label: r.message, durationMs: r.durationMs }))

/** 한 건이어도 곧바로 알림음을 울리는 유형 (지금 alertLevel 의 SEVERE_TYPES 와 같은 생각) */
const SEVERE_KINDS: ReadonlySet<string> = new Set(['multi_face'])
/** 이보다 긴 사건은 알림 */
export const LONG_INCIDENT_MS = 30_000

type Signal = { at: number; cam: Kind; on: boolean } | { at: number; browser: BrowserKind }
const s = (sec: number) => sec * 1000
const cam = (kind: Kind, from: number, to: number): Signal[] => [
  { at: s(from), cam: kind, on: true },
  { at: s(to), cam: kind, on: false },
]

export interface Candidate {
  id: number
  name: string
  story: string
  signals: Signal[]
}

const STORIES: Candidate[] = [
  { id: 1, name: '김지원', story: '20초에 옆을 1.2초 흘끗 봄', signals: cam('head_turn', 20, 21.2) },
  {
    id: 2,
    name: '박서연',
    story: '15~35초 자리 비움, 그 사이 창·탭 이동',
    signals: [...cam('no_face', 15, 35), { at: s(20), browser: 'window_blur' }, { at: s(22), browser: 'tab_hidden' }],
  },
  {
    id: 3,
    name: '이도윤',
    story: '시선 이탈 세 번 (각 6~8초)',
    signals: [...cam('gaze_away', 10, 18), ...cam('gaze_away', 40, 47), ...cam('gaze_away', 70, 76)],
  },
  { id: 4, name: '최하은', story: '50초에 다른 사람이 3초 비침', signals: cam('multi_face', 50, 53) },
  {
    id: 5,
    name: '정민준',
    story: '30초 붙여넣기, 60초 창 이동',
    signals: [
      { at: s(30), browser: 'paste' },
      { at: s(60), browser: 'window_blur' },
    ],
  },
  { id: 6, name: '한유진', story: '5초부터 55초 동안 자리 비움', signals: cam('no_face', 5, 60) },
]
/** 신호는 시각 순으로 (자리 비움 도중의 창 이동처럼 겹친 신호가 뒤로 밀리지 않게) */
export const CANDIDATES: Candidate[] = STORIES.map((c) => ({ ...c, signals: [...c.signals].sort((a, b) => a.at - b.at) }))
export const END_MS = s(90)
export const TICK_MS = 100

export interface Warning {
  id: string
  t: number
  message: string
  camera: boolean
}

export interface CandidateSim {
  conditions: Record<string, boolean>
  cursor: number
  engine: RuleEngine
  warnings: Warning[]
  alt: IncidentState
}

export function newCandidateSim(): CandidateSim {
  return { conditions: {}, cursor: 0, engine: new RuleEngine(RULES), warnings: [], alt: initialState }
}

/** 응시자 한 명을 TICK_MS 만큼 진행 (RuleEngine 은 가변이라 같은 시각에 두 번 부르지 않는다) */
export function advanceCandidate(c: Candidate, sim: CandidateSim, t: number): CandidateSim {
  let { conditions, cursor } = sim
  const browser: BrowserKind[] = []
  while (cursor < c.signals.length && c.signals[cursor].at <= t) {
    const sig = c.signals[cursor++]
    if ('cam' in sig) conditions = { ...conditions, [sig.cam]: sig.on }
    else browser.push(sig.browser)
  }
  const fired = sim.engine.evaluate(conditions, t).map((f) => ({ message: f.message, camera: true }))
  const added = [...fired, ...browser.map((b) => ({ message: BROWSER_LABELS[b], camera: false }))].map((w, i) => ({
    ...w,
    id: `${c.id}-${t}-${i}`,
    t,
  }))
  return {
    conditions,
    cursor,
    engine: sim.engine,
    warnings: [...sim.warnings, ...added],
    alt: step(
      sim.alt,
      SPECS,
      conditions,
      browser.map((kind) => ({ kind, label: BROWSER_LABELS[kind] })),
      t,
    ),
  }
}

export interface Episode {
  key: string
  candidateId: number
  incidents: Incident[]
  startedAt: number
  open: boolean
  alerting: boolean
}

export function episodesOf(candidateId: number, incidents: readonly Incident[]): Episode[] {
  const map = new Map<number, Incident[]>()
  for (const i of incidents) map.set(i.episode, [...(map.get(i.episode) ?? []), i])
  return [...map.entries()].map(([ep, items]) => ({
    key: `${candidateId}-${ep}`,
    candidateId,
    incidents: items,
    startedAt: items[0].startedAt,
    open: items.some((i) => i.endedAt === null),
    alerting: shouldAlert(items),
  }))
}

/** 알림음 기준: 심각 유형, 카메라와 브라우저가 겹친 묶음, 아주 긴 사건 (진행 중이면 지금까지 길이로 본다) */
export function shouldAlert(items: readonly Incident[], now = Number.POSITIVE_INFINITY): boolean {
  const hasCam = items.some((i) => i.source === 'CAM')
  const hasBrowser = items.some((i) => i.source === 'BROWSER')
  return (
    items.some((i) => SEVERE_KINDS.has(i.kind)) ||
    (hasCam && hasBrowser) ||
    items.some((i) => (i.endedAt ?? now) - i.startedAt >= LONG_INCIDENT_MS)
  )
}

export interface BoardRow {
  candidate: Candidate
  live: Incident | null
  pending: number
  lastAt: number
}

/** 봐야 할 순서: 진행 중 사건이 있는 사람 → 판단 안 한 묶음이 많은 사람 → 최근에 일이 있던 사람 */
export function rankBoard(rows: readonly BoardRow[]): BoardRow[] {
  return [...rows].sort(
    (a, b) => Number(!!b.live) - Number(!!a.live) || b.pending - a.pending || b.lastAt - a.lastAt || a.candidate.id - b.candidate.id,
  )
}
