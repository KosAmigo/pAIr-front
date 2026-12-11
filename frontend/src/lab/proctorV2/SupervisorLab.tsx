// 개발 전용 비교 화면 (감독관): 응시자 6명의 가짜 신호를 지금 방식(이벤트 목록)과 대안(위험 순 보드 + 묶음 판단)으로 보여 준다.
// 열기: /lab-proctor-v2-supervisor.html
import { EvidenceModal, type EvidenceTarget } from './EvidenceModal.tsx'
import { useEffect, useRef, useState } from 'react'
import {
  CANDIDATES,
  END_MS,
  TICK_MS,
  advanceCandidate,
  episodesOf,
  newCandidateSim,
  rankBoard,
  shouldAlert,
  type BoardRow,
  type CandidateSim,
  type Episode,
} from './supervisor.ts'

type Mode = 'current' | 'alt'
type Verdict = 'ok' | 'suspect'

interface World {
  t: number
  sims: CandidateSim[]
}

const newWorld = (): World => ({ t: 0, sims: CANDIDATES.map(newCandidateSim) })
const sec = (ms: number) => `${(ms / 1000).toFixed(0)}초`
const btn = 'rounded-md border px-3 py-1.5 text-sm font-medium'

export default function SupervisorLab() {
  const [world, setWorld] = useState(newWorld)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(4)
  const [mode, setMode] = useState<Mode>('alt')
  const [selected, setSelected] = useState(CANDIDATES[0].id)
  const [verdicts, setVerdicts] = useState<Record<string, Verdict>>({})
  const [watching, setWatching] = useState<EvidenceTarget | null>(null)

  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => {
      setWorld((w) => {
        let next = w
        for (let i = 0; i < speed && next.t < END_MS; i++) {
          const t = next.t + TICK_MS
          next = { t, sims: next.sims.map((sim, k) => advanceCandidate(CANDIDATES[k], sim, t)) }
        }
        return next
      })
    }, TICK_MS)
    return () => clearInterval(id)
  }, [playing, speed])

  const restart = () => {
    setWorld(newWorld())
    setVerdicts({})
    setPlaying(true)
  }
  const judge = (key: string, v: Verdict) => setVerdicts((m) => ({ ...m, [key]: v }))

  const episodes = world.sims.map((sim, k) => episodesOf(CANDIDATES[k].id, sim.alt.incidents))
  const camWarnings = world.sims.flatMap((sim) => sim.warnings.filter((w) => w.camera))
  const allEpisodes = episodes.flat()
  const metrics = {
    current: { judge: camWarnings.length, sound: camWarnings.length },
    alt: {
      judge: allEpisodes.filter((e) => e.incidents.some((i) => i.source === 'CAM')).length,
      sound: allEpisodes.filter((e) => shouldAlert(e.incidents, world.t)).length,
    },
  }

  return (
    <div className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <header className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <h1 className="text-xl font-bold">감독관 화면 대안 시제품 (실시간 감독)</h1>
          <p className="mt-1 text-sm text-slate-600">
            응시자 6명의 가짜 신호를 {sec(END_MS)} 동안 흘립니다. 위 버튼으로 지금 방식과 대안을 바꿔 보세요.{' '}
            <a className="text-indigo-700 underline" href="/lab-proctor-v2.html">
              응시자 화면 비교로
            </a>
          </p>
        </div>
      </header>

      <section className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-4">
        <button className={`${btn} w-[140px] border-indigo-600 bg-indigo-600 text-white`} onClick={restart}>
          {world.t === 0 ? '시나리오 재생' : '처음부터 다시'}
        </button>
        <button className={`${btn} w-[90px] border-slate-300`} onClick={() => setPlaying((p) => !p)} disabled={world.t >= END_MS}>
          {playing && world.t < END_MS ? '멈춤' : '이어서'}
        </button>
        {[1, 4].map((n) => (
          <button
            key={n}
            className={`${btn} ${speed === n ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300'}`}
            onClick={() => setSpeed(n)}
          >
            ×{n}
          </button>
        ))}
        <span className="font-mono text-sm tabular-nums">
          {sec(world.t)} / {sec(END_MS)}
        </span>
        <div role="radiogroup" aria-label="보기 방식" className="ml-auto flex overflow-hidden rounded-md border border-slate-300">
          {(['current', 'alt'] as const).map((m) => (
            <button
              key={m}
              role="radio"
              aria-checked={mode === m}
              className={`w-[120px] px-3 py-1.5 text-sm font-medium ${mode === m ? 'bg-slate-900 text-white' : 'bg-white'}`}
              onClick={() => setMode(m)}
            >
              {m === 'current' ? '지금 방식' : '대안'}
            </button>
          ))}
        </div>
      </section>

      <Metrics metrics={metrics} />

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {mode === 'current' ? (
          <>
            <CurrentTable world={world} selected={selected} onSelect={setSelected} />
            <CurrentDetail world={world} selected={selected} verdicts={verdicts} onJudge={judge} />
          </>
        ) : (
          <>
            <AltBoard
              world={world}
              episodes={episodes}
              verdicts={verdicts}
              selected={selected}
              onSelect={setSelected}
              onWatch={setWatching}
            />
            <AltDetail
              episodes={episodes[CANDIDATES.findIndex((c) => c.id === selected)]}
              now={world.t}
              verdicts={verdicts}
              onJudge={judge}
              name={CANDIDATES.find((c) => c.id === selected)?.name ?? ''}
            />
          </>
        )}
      </div>

      <Notes />
      {watching && <EvidenceModal target={watching} t={world.t} onClose={() => setWatching(null)} />}
    </div>
  )
}

function Metrics({ metrics }: { metrics: Record<Mode, { judge: number; sound: number }> }) {
  const cell = (label: string, cur: number, alt: number) => (
    <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 font-mono text-sm tabular-nums">
        지금 <strong className="text-lg">{cur}</strong> <span className="mx-2 text-slate-300">→</span> 대안{' '}
        <strong className="text-lg text-indigo-700">{alt}</strong>
      </p>
    </div>
  )
  return (
    <section className="mt-4 grid gap-3 sm:grid-cols-2" aria-label="두 방식 비교">
      {cell('감독관이 판단해야 할 건수 (카메라)', metrics.current.judge, metrics.alt.judge)}
      {cell('알림음이 울린 횟수', metrics.current.sound, metrics.alt.sound)}
    </section>
  )
}

function Panel({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <section className="flex min-h-[420px] flex-col rounded-lg border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-4 py-3">
        <h2 className="font-bold">{title}</h2>
        <p className="text-xs text-slate-500">{sub}</p>
      </div>
      {children}
    </section>
  )
}

/* ───────── 지금 방식 ───────── */

function CurrentTable({ world, selected, onSelect }: { world: World; selected: number; onSelect: (id: number) => void }) {
  return (
    <Panel title="응시자 표" sub="지금: 고정 순서. 빨간 점 숫자 = 이벤트 수 (5초마다 갱신)">
      <table className="w-full text-sm">
        <tbody>
          {CANDIDATES.map((c, k) => {
            const n = world.sims[k].warnings.length
            return (
              <tr
                key={c.id}
                onClick={() => onSelect(c.id)}
                className={`cursor-pointer border-b border-slate-100 ${selected === c.id ? 'bg-indigo-50' : 'hover:bg-slate-50'}`}
              >
                <td className="px-4 py-2.5 font-medium">{c.name}</td>
                <td className="py-2.5 text-slate-500">응시 중</td>
                <td className="px-4 py-2.5 text-right">
                  {n > 0 && <span className="rounded-full bg-rose-600 px-2 py-0.5 text-xs font-semibold text-white">● {n}</span>}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Panel>
  )
}

interface CurrentDetailProps {
  world: World
  selected: number
  verdicts: Record<string, Verdict>
  onJudge: (key: string, v: Verdict) => void
}

function CurrentDetail({ world, selected, verdicts, onJudge }: CurrentDetailProps) {
  const k = CANDIDATES.findIndex((c) => c.id === selected)
  const list = [...world.sims[k].warnings].reverse()
  return (
    <Panel
      title={`감독 기록 · ${CANDIDATES[k].name}`}
      sub="지금: 이벤트 한 건씩 카드. 카메라 이벤트마다 판단·알림음, 브라우저 이벤트는 이력만"
    >
      <ul className="flex-1 overflow-auto p-4 text-sm">
        {list.map((w) => (
          <li key={w.id} className="mb-2 flex items-center gap-3 rounded-md border border-slate-200 px-3 py-2">
            <span className="w-12 font-mono text-xs text-slate-400 tabular-nums">{sec(w.t)}</span>
            <span className="flex-1">{w.message}</span>
            {w.camera ? (
              <VerdictButtons value={verdicts[w.id]} onChange={(v) => onJudge(w.id, v)} />
            ) : (
              <span className="text-xs text-slate-400">이력</span>
            )}
          </li>
        ))}
        {list.length === 0 && <li className="text-slate-400">이벤트 없음</li>}
      </ul>
    </Panel>
  )
}

/* ───────── 대안 ───────── */

interface AltBoardProps {
  world: World
  episodes: Episode[][]
  verdicts: Record<string, Verdict>
  selected: number
  onSelect: (id: number) => void
  onWatch: (target: EvidenceTarget) => void
}

function AltBoard({ world, episodes, verdicts, selected, onSelect, onWatch }: AltBoardProps) {
  const rows: BoardRow[] = CANDIDATES.map((candidate, k) => {
    const incidents = world.sims[k].alt.incidents
    return {
      candidate,
      live: incidents.find((i) => i.endedAt === null) ?? null,
      pending: episodes[k].filter((e) => !verdicts[e.key]).length,
      lastAt: incidents.at(-1)?.startedAt ?? -1,
    }
  })
  return (
    <Panel title="봐야 할 순서" sub="대안: 진행 중 사건 → 판단 대기 많은 순 → 최근 순으로 자동 정렬">
      <ol className="flex flex-col gap-2 p-4">
        {rankBoard(rows).map(({ candidate, live, pending, lastAt }) => {
          const tone = live ? 'border-rose-300 bg-rose-50' : pending ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white'
          const status = live
            ? `기록 중: ${live.label} ${sec(world.t - live.startedAt)}째`
            : pending
              ? `판단 대기 ${pending}묶음`
              : lastAt >= 0
                ? '모두 판단함'
                : '이상 없음'
          return (
            <li key={candidate.id}>
              <div
                className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 ${tone} ${selected === candidate.id ? 'ring-2 ring-indigo-500' : ''}`}
              >
                <button className="flex-1 text-left" onClick={() => onSelect(candidate.id)}>
                  <span className="block font-medium">{candidate.name}</span>
                  <span
                    className={`block text-xs ${live ? 'font-semibold text-rose-700' : pending ? 'text-amber-800' : 'text-emerald-700'}`}
                  >
                    {status}
                  </span>
                </button>
                {live && (
                  <button
                    className={`${btn} border-rose-400 bg-white text-rose-700`}
                    onClick={() => onWatch({ name: candidate.name, label: live.label, startedAt: live.startedAt })}
                  >
                    증거 보기
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}

interface AltDetailProps {
  episodes: Episode[]
  now: number
  verdicts: Record<string, Verdict>
  onJudge: (key: string, v: Verdict) => void
  name: string
}

function AltDetail({ episodes, now, verdicts, onJudge, name }: AltDetailProps) {
  const list = [...episodes].reverse()
  const [focus, setFocus] = useState(0)
  const listRef = useRef(list)
  listRef.current = list
  const focusRef = useRef(focus)
  focusRef.current = focus

  // J/K 로 묶음 이동, 1/2 로 판단 (입력칸이 없어 화면 어디서나 받는다)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const items = listRef.current
      if (items.length === 0) return
      const i = Math.min(focusRef.current, items.length - 1)
      if (e.key === 'j') setFocus(Math.min(items.length - 1, i + 1))
      else if (e.key === 'k') setFocus(Math.max(0, i - 1))
      else if (e.key === '1') onJudge(items[i].key, 'ok')
      else if (e.key === '2') onJudge(items[i].key, 'suspect')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onJudge])

  const done = list.filter((e) => verdicts[e.key]).length
  return (
    <Panel title={`묶음 판단 · ${name}`} sub="대안: 가까운 사건을 한 묶음으로, 판단도 묶음에 한 번. 단축키 J/K 이동 · 1 정상 · 2 부정 의심">
      <p className="px-4 pt-3 text-xs text-slate-500">
        검토 {done}/{list.length}
      </p>
      <ul className="flex-1 overflow-auto p-4 text-sm">
        {list.map((ep, i) => (
          <EpisodeCard
            key={ep.key}
            ep={ep}
            now={now}
            focused={i === Math.min(focus, list.length - 1)}
            verdict={verdicts[ep.key]}
            onJudge={(v) => onJudge(ep.key, v)}
            onFocus={() => setFocus(i)}
          />
        ))}
        {list.length === 0 && <li className="text-slate-400">사건 없음</li>}
      </ul>
    </Panel>
  )
}

interface EpisodeCardProps {
  ep: Episode
  now: number
  focused: boolean
  verdict: Verdict | undefined
  onJudge: (v: Verdict) => void
  onFocus: () => void
}

function EpisodeCard({ ep, now, focused, verdict, onJudge, onFocus }: EpisodeCardProps) {
  const end = Math.max(...ep.incidents.map((i) => i.endedAt ?? now))
  const span = Math.max(1000, end - ep.startedAt)
  const alerting = shouldAlert(ep.incidents, now)
  return (
    <li
      onClick={onFocus}
      className={`mb-3 rounded-lg border p-3 ${focused ? 'border-indigo-500 shadow' : 'border-slate-200'} ${verdict ? 'opacity-60' : ''}`}
    >
      <div className="flex items-center gap-2">
        <span className="font-mono text-xs text-slate-400 tabular-nums">{sec(ep.startedAt)}</span>
        <span className="font-semibold">{ep.incidents.length > 1 ? `사건 ${ep.incidents.length}개 묶음` : ep.incidents[0].label}</span>
        {alerting && <span className="rounded-sm bg-rose-100 px-1.5 text-xs font-semibold text-rose-700">🔔 알림</span>}
        {ep.open && <span className="rounded-sm bg-rose-600 px-1.5 text-xs font-semibold text-white">진행 중</span>}
        <span className="ml-auto">
          <VerdictButtons value={verdict} onChange={onJudge} />
        </span>
      </div>
      {/* 묶음 안 사건을 한 줄 타임라인에 겹쳐 그린다: 카메라는 막대, 브라우저는 점 */}
      <div className="relative mt-3 h-5 rounded bg-slate-100" aria-hidden>
        {ep.incidents.map((i) => {
          const left = ((i.startedAt - ep.startedAt) / span) * 100
          const width = (((i.endedAt ?? now) - i.startedAt) / span) * 100
          return i.source === 'CAM' ? (
            <span
              key={i.id}
              className="absolute inset-y-1 rounded bg-rose-400"
              style={{ left: `${left}%`, width: `${Math.max(1, width)}%` }}
            />
          ) : (
            <span
              key={i.id}
              className="absolute top-1/2 size-2.5 -translate-y-1/2 rounded-full bg-indigo-600"
              style={{ left: `${left}%` }}
            />
          )
        })}
      </div>
      <ul className="mt-2 space-y-0.5 text-xs text-slate-600">
        {ep.incidents.map((i) => (
          <li key={i.id}>
            {sec(i.startedAt)} · {i.label} ·{' '}
            {i.source === 'BROWSER'
              ? '순간'
              : i.endedAt === null
                ? `진행 중 ${sec(now - i.startedAt)}`
                : `${sec(i.endedAt - i.startedAt)} 동안`}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-slate-400">증거 사진(앞 8초·뒤 4초) 자리</p>
    </li>
  )
}

function VerdictButtons({ value, onChange }: { value: Verdict | undefined; onChange: (v: Verdict) => void }) {
  const opt = (v: Verdict, label: string, on: string) => (
    <button
      type="button"
      aria-pressed={value === v}
      onClick={(e) => {
        e.stopPropagation()
        onChange(v)
      }}
      className={`w-[72px] rounded border px-2 py-0.5 text-xs ${value === v ? on : 'border-slate-300 bg-white'}`}
    >
      {label}
    </button>
  )
  return (
    <span className="inline-flex gap-1">
      {opt('ok', '정상', 'border-emerald-600 bg-emerald-600 text-white')}
      {opt('suspect', '부정 의심', 'border-rose-600 bg-rose-600 text-white')}
    </span>
  )
}

const NOTES: [string, string, string][] = [
  ['첫 화면', '응시자 표(고정 순서) + 빨간 점 숫자', '봐야 할 순서로 자동 정렬된 카드. "기록 중: 얼굴 없음 23초째"처럼 지금 상태 한 줄'],
  ['판단 단위', '이벤트 한 건마다 정상/부정 의심', '5초 안에 이어진 사건 묶음에 한 번. 카메라·브라우저를 한 타임라인에'],
  ['알림음', '카메라 이벤트마다', '심각 유형(여러 사람), 카메라+브라우저 겹침, 30초 넘는 사건일 때만'],
  [
    '증거 확인',
    '응시자를 열고 → 감독 기록 → 사진 열기',
    '진행 중 사건 카드의 "증거 보기" 한 번 (실시간 영상·화면 공유는 비용 때문에 쓰지 않음)',
  ],
  ['검토 속도', '마우스로 카드마다 클릭', '검토 진행률 + J/K 이동, 1/2 판단'],
  ['백엔드', '-', '처음엔 바꿀 것 없음 (묶기는 화면에서 시작 시각·길이로 계산). 묶음 단위 판단 저장만 나중에'],
]

function Notes() {
  return (
    <section className="mt-6 rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="mb-2 font-bold">무엇이 다르고 왜 그런가</h2>
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-slate-500">
          <tr>
            <th className="w-28 py-1">항목</th>
            <th className="py-1">지금 방식</th>
            <th className="py-1">대안</th>
          </tr>
        </thead>
        <tbody>
          {NOTES.map(([k, cur, alt]) => (
            <tr key={k} className="border-t border-slate-100 align-top">
              <td className="py-2 font-medium">{k}</td>
              <td className="py-2 pr-4 text-slate-600">{cur}</td>
              <td className="py-2">{alt}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-slate-500">한계: 가짜 신호, 사진은 자리만. 응시자 이름은 지어낸 것.</p>
    </section>
  )
}
