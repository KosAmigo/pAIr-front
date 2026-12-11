// 대안 설계: "경고를 반복해서 쏘는" 대신 "이상 구간 하나 = 사건 하나"로 본다.
// - 지속 시간 전(예고 구간)에는 응시자에게만 살짝 알리고 기록하지 않는다 → 고칠 기회를 준다
// - 지속 시간을 넘으면 사건을 하나 열고, 정상으로 돌아오면 닫으며 총 길이를 적는다 (쿨다운 반복 없음)
// - 가까운 시각에 일어난 카메라·브라우저 사건은 한 묶음(에피소드)으로 엮는다
// 순수 함수라 상태를 바꾸지 않고 새 상태를 돌려준다. 시각은 시뮬레이션 ms.

export interface CamSpec {
  kind: string
  label: string
  durationMs: number
}

export interface Incident {
  id: number
  kind: string
  label: string
  source: 'CAM' | 'BROWSER'
  startedAt: number
  /** 아직 이어지는 중이면 null */
  endedAt: number | null
  episode: number
}

interface Run {
  since: number
  lastTrue: number
  incidentId: number | null
}

export interface IncidentState {
  runs: Readonly<Record<string, Run>>
  incidents: readonly Incident[]
  nextId: number
  nextEpisode: number
  /** 서버로 보낼 변경 수 (사건 열림 1 + 닫힘 1). 같은 id 로 덮어쓰는 방식을 가정 */
  sends: number
}

export const GRACE_MS = 400
/** 이만큼 이어지면 응시자에게 예고한다 (기록은 아직) */
export const NUDGE_MS = 500
/** 앞 사건이 열려 있거나 이 시간 안에 끝났으면 같은 에피소드로 묶는다 */
export const EPISODE_GAP_MS = 5000

export const initialState: IncidentState = { runs: {}, incidents: [], nextId: 1, nextEpisode: 1, sends: 0 }

function episodeFor(state: IncidentState, t: number): { episode: number; nextEpisode: number } {
  const last = state.incidents.at(-1)
  const joins = state.incidents.some((i) => i.episode === last?.episode && (i.endedAt === null || t - i.endedAt <= EPISODE_GAP_MS))
  if (last && joins) return { episode: last.episode, nextEpisode: state.nextEpisode }
  return { episode: state.nextEpisode, nextEpisode: state.nextEpisode + 1 }
}

function openIncident(
  state: IncidentState,
  t: number,
  fields: Pick<Incident, 'kind' | 'label' | 'source' | 'startedAt'> & { endedAt: number | null },
): IncidentState {
  const { episode, nextEpisode } = episodeFor(state, t)
  const incident: Incident = { id: state.nextId, episode, ...fields }
  return { ...state, incidents: [...state.incidents, incident], nextId: state.nextId + 1, nextEpisode, sends: state.sends + 1 }
}

function closeIncident(state: IncidentState, id: number, t: number): IncidentState {
  return {
    ...state,
    incidents: state.incidents.map((i) => (i.id === id ? { ...i, endedAt: t } : i)),
    sends: state.sends + 1,
  }
}

function stepCam(state: IncidentState, spec: CamSpec, active: boolean, t: number): IncidentState {
  const run = state.runs[spec.kind]
  if (!active) {
    if (!run || t - run.lastTrue <= GRACE_MS) return state
    const { [spec.kind]: _ended, ...rest } = state.runs
    const cleared = { ...state, runs: rest }
    return run.incidentId === null ? cleared : closeIncident(cleared, run.incidentId, run.lastTrue)
  }
  const current: Run = run ? { ...run, lastTrue: t } : { since: t, lastTrue: t, incidentId: null }
  let next: IncidentState = { ...state, runs: { ...state.runs, [spec.kind]: current } }
  if (current.incidentId === null && t - current.since >= spec.durationMs) {
    next = openIncident(next, t, { kind: spec.kind, label: spec.label, source: 'CAM', startedAt: current.since, endedAt: null })
    next = { ...next, runs: { ...next.runs, [spec.kind]: { ...current, incidentId: next.nextId - 1 } } }
  }
  return next
}

/** 한 틱: 카메라 조건(지속형)과 그 사이 일어난 브라우저 이벤트(순간형)를 반영한다 */
export function step(
  state: IncidentState,
  specs: readonly CamSpec[],
  conditions: Readonly<Record<string, boolean>>,
  browser: readonly { kind: string; label: string }[],
  t: number,
): IncidentState {
  const afterCam = specs.reduce((s, spec) => stepCam(s, spec, conditions[spec.kind] === true, t), state)
  return browser.reduce(
    (s, b) => openIncident(s, t, { kind: b.kind, label: b.label, source: 'BROWSER', startedAt: t, endedAt: t }),
    afterCam,
  )
}

export type LiveStatus =
  | { level: 'ok' }
  | { level: 'nudge'; label: string; leftMs: number; progress: number }
  | { level: 'recording'; label: string; heldMs: number }

/** 응시자 상태줄에 띄울 한 줄: 기록 중 > 예고 > 정상 순으로 가장 급한 것 하나 */
export function liveStatus(state: IncidentState, specs: readonly CamSpec[], t: number): LiveStatus {
  const live = specs.flatMap((spec) => {
    const run = state.runs[spec.kind]
    return run && t - run.lastTrue <= GRACE_MS ? [{ spec, run, held: t - run.since }] : []
  })
  const recording = live.find((l) => l.run.incidentId !== null)
  if (recording) return { level: 'recording', label: recording.spec.label, heldMs: recording.held }
  const nudge = live.filter((l) => l.held >= NUDGE_MS).sort((a, b) => b.held / b.spec.durationMs - a.held / a.spec.durationMs)[0]
  if (nudge)
    return {
      level: 'nudge',
      label: nudge.spec.label,
      leftMs: nudge.spec.durationMs - nudge.held,
      progress: nudge.held / nudge.spec.durationMs,
    }
  return { level: 'ok' }
}
