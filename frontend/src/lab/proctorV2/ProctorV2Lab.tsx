// 개발 전용 비교 화면: 같은 가짜 신호를 지금 설계(규칙 엔진 경고)와 대안 설계(사건 단위)에 동시에 흘려 응시자 화면을 나란히 보여 준다.
// 기존 코드는 읽기만 한다 (RuleEngine·PC_RULES). 열기: /lab-proctor-v2.html
import { useEffect, useRef, useState } from 'react'
import { RuleEngine } from '../../proctor/core/RuleEngine.ts'
import { PC_RULES } from '../../proctor/core/pcRules.ts'
import { initialState, liveStatus, step, type Incident, type IncidentState } from './incidents.ts'
import { BROWSER_LABELS, CAM_KINDS, CAM_SPECS, SCENARIO, SCENARIO_END_MS, type BrowserKind, type CamKind } from './scenario.ts'

const TICK_MS = 100
const TOAST_MS = 4000
const MAX_LOG = 50
const SHORT: Record<string, string> = { no_face: '얼굴 없음', head_turn: '고개 돌림', gaze_away: '시선 이탈' }

interface Warning {
  id: number
  t: number
  message: string
}

interface Sim {
  t: number
  cursor: number
  conditions: Record<CamKind, boolean>
  pendingBrowser: BrowserKind[]
  notes: string[]
  // 지금 설계
  engine: RuleEngine
  log: Warning[]
  warnSeq: number
  // 대안 설계
  alt: IncidentState
}

function newSim(): Sim {
  return {
    t: 0,
    cursor: 0,
    conditions: { no_face: false, head_turn: false, gaze_away: false },
    pendingBrowser: [],
    notes: [],
    engine: new RuleEngine(PC_RULES.filter((r) => (CAM_KINDS as readonly string[]).includes(r.kind))),
    log: [],
    warnSeq: 0,
    alt: initialState,
  }
}

/** 시뮬레이션 시간을 TICK_MS 만큼 진행한다. 시나리오 재생 중이면 그 시각의 신호를 먼저 반영한다 */
function advance(sim: Sim, playing: boolean): Sim {
  const t = sim.t + TICK_MS
  let { cursor, conditions, notes } = sim
  const browser = [...sim.pendingBrowser]
  while (playing && cursor < SCENARIO.length && SCENARIO[cursor].at <= t) {
    const item = SCENARIO[cursor++]
    if ('cam' in item) conditions = { ...conditions, [item.cam]: item.on }
    else browser.push(item.browser)
    if (item.note) notes = [...notes, `${(item.at / 1000).toFixed(1)}초 · ${item.note}`]
  }
  const fired = sim.engine.evaluate(conditions, t).map((f) => f.message)
  const newWarnings = [...fired, ...browser.map((b) => BROWSER_LABELS[b])].map((message, i) => ({ id: sim.warnSeq + i, t, message }))
  return {
    ...sim,
    t,
    cursor,
    conditions,
    notes,
    pendingBrowser: [],
    log: [...newWarnings.reverse(), ...sim.log].slice(0, MAX_LOG),
    warnSeq: sim.warnSeq + newWarnings.length,
    alt: step(
      sim.alt,
      CAM_SPECS,
      conditions,
      browser.map((kind) => ({ kind, label: BROWSER_LABELS[kind] })),
      t,
    ),
  }
}

const sec = (ms: number) => `${(ms / 1000).toFixed(1)}초`

export default function ProctorV2Lab() {
  const [sim, setSim] = useState(newSim)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const playingRef = useRef(playing)
  playingRef.current = playing

  useEffect(() => {
    const id = setInterval(() => {
      setSim((s) => {
        let next = s
        for (let i = 0; i < speed; i++) next = advance(next, playingRef.current)
        if (playingRef.current && next.t >= SCENARIO_END_MS) setPlaying(false)
        return next
      })
    }, TICK_MS)
    return () => clearInterval(id)
  }, [speed])

  const reset = () => {
    setPlaying(false)
    setSim(newSim())
  }
  const play = () => {
    setSim(newSim())
    setPlaying(true)
  }
  const toggleCam = (k: CamKind) => setSim((s) => ({ ...s, conditions: { ...s.conditions, [k]: !s.conditions[k] } }))
  const fireBrowser = (k: BrowserKind) => setSim((s) => ({ ...s, pendingBrowser: [...s.pendingBrowser, k] }))

  return (
    <div className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <header className="mb-4">
        <h1 className="text-xl font-bold">카메라 감독 대안 설계 시제품 (응시자 화면)</h1>
        <p className="mt-1 text-sm text-slate-600">
          같은 가짜 신호를 왼쪽(지금 설계: 규칙 엔진 경고)과 오른쪽(대안: 사건 단위)에 동시에 흘립니다. 판정 기준(지속 시간)은 같은 PC_RULES
          값을 씁니다.
        </p>
      </header>

      <Controls
        sim={sim}
        playing={playing}
        speed={speed}
        onPlay={play}
        onReset={reset}
        onSpeed={setSpeed}
        onToggleCam={toggleCam}
        onBrowser={fireBrowser}
      />

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <CurrentSide sim={sim} />
        <AltSide sim={sim} />
      </div>

      <Differences />
    </div>
  )
}

interface ControlsProps {
  sim: Sim
  playing: boolean
  speed: number
  onPlay: () => void
  onReset: () => void
  onSpeed: (n: number) => void
  onToggleCam: (k: CamKind) => void
  onBrowser: (k: BrowserKind) => void
}

function Controls({ sim, playing, speed, onPlay, onReset, onSpeed, onToggleCam, onBrowser }: ControlsProps) {
  const btn = 'rounded-md border px-3 py-1.5 text-sm font-medium'
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center gap-2">
        <button className={`${btn} w-[140px] border-indigo-600 bg-indigo-600 text-white`} onClick={onPlay}>
          {playing ? '처음부터 다시' : '시나리오 재생'}
        </button>
        <button className={`${btn} border-slate-300`} onClick={onReset}>
          초기화
        </button>
        <span className="ml-2 text-sm text-slate-500">속도</span>
        {[1, 4].map((n) => (
          <button
            key={n}
            className={`${btn} ${speed === n ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300'}`}
            onClick={() => onSpeed(n)}
          >
            ×{n}
          </button>
        ))}
        <span className="ml-auto font-mono text-sm tabular-nums">
          {sec(sim.t)} / {sec(SCENARIO_END_MS)}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-slate-500">직접 켜기:</span>
        {CAM_SPECS.map((s) => {
          const on = sim.conditions[s.kind as CamKind]
          return (
            <button
              key={s.kind}
              aria-pressed={on}
              className={`${btn} ${on ? 'border-rose-500 bg-rose-50 text-rose-700' : 'border-slate-300'}`}
              onClick={() => onToggleCam(s.kind as CamKind)}
            >
              {SHORT[s.kind]} {on ? '켜짐' : '꺼짐'}
            </button>
          )
        })}
        {(Object.keys(BROWSER_LABELS) as BrowserKind[]).map((k) => (
          <button key={k} className={`${btn} border-slate-300`} onClick={() => onBrowser(k)}>
            {k.toUpperCase()}
          </button>
        ))}
      </div>
      {sim.notes.length > 0 && <p className="mt-2 text-xs text-slate-500">지난 장면: {sim.notes.join(' → ')}</p>}
    </section>
  )
}

function Pane({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col rounded-lg border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-4 py-3">
        <h2 className="font-bold">{title}</h2>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>
      {children}
    </section>
  )
}

/** 지금 설계를 흉내: 경고가 날 때마다 토스트 + 로그 한 줄 (최근 50건) */
function CurrentSide({ sim }: { sim: Sim }) {
  const toast = sim.log.find((w) => sim.t - w.t < TOAST_MS)
  return (
    <Pane title="지금 설계" subtitle="SustainedRule 경고마다 토스트 + 로그 한 줄. 이상이 이어지면 쿨다운마다 다시 경고">
      <div className="relative h-28 bg-slate-800">
        <p className="p-3 text-xs text-slate-400">시험 화면 (코드 편집기 자리)</p>
        {toast && (
          <div role="alert" className="absolute top-3 right-3 rounded-md bg-rose-600 px-3 py-2 text-sm font-medium text-white shadow">
            ⚠ {toast.message}
          </div>
        )}
      </div>
      <Stats
        items={[
          ['응시자가 본 경고', sim.log.length],
          ['서버 전송', sim.log.length],
        ]}
      />
      <ul className="max-h-72 overflow-auto px-4 pb-4 text-sm">
        {sim.log.map((w) => (
          <li key={w.id} className="flex gap-3 border-b border-slate-100 py-1.5">
            <span className="w-14 shrink-0 font-mono text-xs text-slate-400 tabular-nums">{sec(w.t)}</span>
            {w.message}
          </li>
        ))}
        {sim.log.length === 0 && <li className="py-3 text-slate-400">경고 없음</li>}
      </ul>
    </Pane>
  )
}

/** 대안 설계: 상태줄 하나(정상/예고/기록 중) + 사건을 에피소드로 묶은 목록 */
function AltSide({ sim }: { sim: Sim }) {
  const status = liveStatus(sim.alt, CAM_SPECS, sim.t)
  const episodes = groupBy(sim.alt.incidents)
  return (
    <Pane title="대안 설계" subtitle="이상 구간 하나 = 사건 하나. 기록 전 예고, 가까운 사건은 한 에피소드로 묶음">
      <div className="h-28 bg-slate-800">
        <StatusBar status={status} />
        <p className="p-3 text-xs text-slate-400">시험 화면 (코드 편집기 자리)</p>
      </div>
      <Stats
        items={[
          ['기록된 사건', sim.alt.incidents.length],
          ['에피소드', episodes.length],
          ['서버 전송', sim.alt.sends],
        ]}
      />
      <ul className="max-h-72 overflow-auto px-4 pb-4 text-sm">
        {episodes.map(([ep, items]) => (
          <li key={ep} className="border-b border-slate-100 py-2">
            <p className="text-xs font-semibold text-slate-500">에피소드 {ep}</p>
            {items.map((i) => (
              <p key={i.id} className="flex gap-3 py-0.5">
                <span className="w-14 shrink-0 font-mono text-xs text-slate-400 tabular-nums">{sec(i.startedAt)}</span>
                <span>{i.label}</span>
                <span className="ml-auto text-xs text-slate-500">
                  {i.source === 'BROWSER'
                    ? '순간'
                    : i.endedAt === null
                      ? `진행 중 ${sec(sim.t - i.startedAt)}`
                      : `${sec(i.endedAt - i.startedAt)} 동안`}
                </span>
              </p>
            ))}
          </li>
        ))}
        {episodes.length === 0 && <li className="py-3 text-slate-400">사건 없음</li>}
      </ul>
    </Pane>
  )
}

function StatusBar({ status }: { status: ReturnType<typeof liveStatus> }) {
  if (status.level === 'ok')
    return (
      <div role="status" className="flex items-center gap-2 bg-emerald-600 px-3 py-1.5 text-sm text-white">
        ● 감독 정상
      </div>
    )
  if (status.level === 'nudge')
    return (
      <div role="status" className="relative bg-amber-500 px-3 py-1.5 text-sm text-slate-950">
        <div className="absolute inset-y-0 left-0 bg-amber-300" style={{ width: `${Math.min(100, status.progress * 100)}%` }} />
        <span className="relative">
          ◐ {status.label} — {sec(Math.max(0, status.leftMs))} 뒤 기록됩니다
        </span>
      </div>
    )
  return (
    <div role="status" className="bg-rose-600 px-3 py-1.5 text-sm text-white">
      ■ 기록 중: {status.label} ({sec(status.heldMs)})
    </div>
  )
}

function Stats({ items }: { items: [string, number][] }) {
  return (
    <dl className="flex gap-6 px-4 py-3">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt className="text-xs text-slate-500">{k}</dt>
          <dd className="font-mono text-lg font-bold tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function groupBy(incidents: readonly Incident[]): [number, Incident[]][] {
  const map = new Map<number, Incident[]>()
  for (const i of incidents) map.set(i.episode, [...(map.get(i.episode) ?? []), i])
  return [...map.entries()].reverse()
}

const DIFFS: [string, string, string][] = [
  [
    '기록 단위',
    '경고(Fired) 1건. 이상이 이어지면 쿨다운마다 다시 경고 (12초 자리 비움 → 2건)',
    '사건 1건 = 시작~끝. 길이는 닫을 때 적음 (12초 자리 비움 → 1건, "12초 동안")',
  ],
  [
    '응시자 안내',
    '기록된 뒤에 토스트로 알림. 이미 늦음',
    '기준의 절반쯤부터 "N초 뒤 기록" 예고. 고칠 기회를 먼저 줌 (1.2초 흘끗 → 예고만, 기록 없음)',
  ],
  ['카메라+브라우저', '각각 별도 경고 줄로 쌓임', '5초 안에 이어진 사건은 한 에피소드로 묶어 "자리 비운 사이 창 이동"처럼 읽힘'],
  ['목록 한도', 'MAX_LOG 50. 오래 앉아 있으면 앞 기록이 밀려남', '사건이 적어 한도가 거의 필요 없음. 에피소드 단위로 접어 보기 쉬움'],
  ['서버 전송', '경고마다 1건을 아웃박스로 보냄', '열림·닫힘 2번(같은 id 덮어쓰기). 진행 중 사건도 서버가 바로 앎'],
  ['상태 모델', 'camHub 가변 상태 + 규칙 객체 내부 상태', 'step(state, 신호) → 새 state 순수 함수. 시나리오 재생·테스트가 쉬움'],
]

function Differences() {
  return (
    <section className="mt-6 rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="mb-2 font-bold">무엇이 다르고 왜 그런가</h2>
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-slate-500">
          <tr>
            <th className="w-32 py-1">항목</th>
            <th className="py-1">지금 설계</th>
            <th className="py-1">대안 설계</th>
          </tr>
        </thead>
        <tbody>
          {DIFFS.map(([k, cur, alt]) => (
            <tr key={k} className="border-t border-slate-100 align-top">
              <td className="py-2 font-medium">{k}</td>
              <td className="py-2 pr-4 text-slate-600">{cur}</td>
              <td className="py-2 text-slate-900">{alt}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-slate-500">
        한계: 가짜 신호만 씀(실제 웹캠 판정 없음). 감독관 화면·서버 저장은 다루지 않음. 이 페이지는 개발 서버에서만 열리고 빌드에 들어가지
        않음.
      </p>
    </section>
  )
}
