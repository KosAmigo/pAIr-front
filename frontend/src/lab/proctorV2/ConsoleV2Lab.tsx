// 개발 전용: 실전 회차 감독관 콘솔 대안 시제품. 응시자 수백 명의 가짜 회차를 워커에서 돌리고,
// 대안(위험 순 보드·묶음 판단·검토 모드)과 지금 콘솔 흉내를 같은 데이터로 바꿔 보며 성능 지표를 띄운다. 열기: /lab-console-v2.html
import { Profiler, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { EvidenceModal, type EvidenceTarget } from './EvidenceModal.tsx'
import { Board, CurrentConsole, Detail, fmtClock, perfCounters, type Verdict } from './consoleParts.tsx'
import { EXAM_MS, rankIds, type CandidateView } from './consoleSim.ts'
import type { FromWorker, ToWorker } from './consoleSim.worker.ts'

type Mode = 'alt' | 'current'
interface Perf {
  latency: number[]
  commitMs: number
  simMs: number
  patches: number
}
interface TaskResult {
  clicks: number
  ms: number
}
interface Task {
  mode: Mode
  target: number
  startedAt: number
  clicks: number
}

const SIZES = [100, 300, 500, 1000]
const SPEEDS = [1, 4, 10]
const SHORT_MS = 8000
const btn = 'rounded-md border px-3 py-1.5 text-sm font-medium'
const seg = (on: boolean) => `px-3 py-1.5 text-sm font-medium ${on ? 'bg-slate-900 text-white' : 'bg-white hover:bg-slate-50'}`

export default function ConsoleV2Lab() {
  const worker = useRef<Worker | null>(null)
  const [n, setN] = useState(500)
  const [speed, setSpeed] = useState(4)
  const [views, setViews] = useState<ReadonlyMap<number, CandidateView>>(new Map())
  const [t, setT] = useState(0)
  const [ended, setEnded] = useState(false)
  const [review, setReview] = useState(false)
  const [mode, setMode] = useState<Mode>('alt')
  const [selected, setSelected] = useState<number | null>(null)
  const [focus, setFocus] = useState(0)
  const [verdicts, setVerdicts] = useState<Record<string, Verdict>>({})
  const [curVerdicts, setCurVerdicts] = useState<Record<string, Verdict>>({})
  const [watching, setWatching] = useState<number | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [alerts, setAlerts] = useState(0)
  const [task, setTask] = useState<Task | null>(null)
  const [results, setResults] = useState<Partial<Record<Mode, TaskResult>>>({})
  const perf = useRef<Perf>({ latency: [], commitMs: 0, simMs: 0, patches: 0 })
  const pendingSentAt = useRef<number | null>(null)
  const seenAlert = useRef(new Set<string>())

  const start = useCallback(
    (size: number) => {
      seenAlert.current = new Set()
      setViews(new Map())
      setT(0)
      setVerdicts({})
      setCurVerdicts({})
      setAlerts(0)
      setSelected(null)
      setReview(false)
      setEnded(false)
      setResults({})
      setTask(null)
      worker.current?.postMessage({ type: 'start', n: size, seed: 7, rate: 1, speed } satisfies ToWorker)
    },
    [speed],
  )

  useEffect(() => {
    const w = new Worker(new URL('./consoleSim.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = (e: MessageEvent<FromWorker>) => {
      const m = e.data
      setViews((prev) => {
        const next = new Map(prev)
        for (const p of m.patches) next.set(p.id, p)
        return next
      })
      // 새로 알림 기준을 넘은 묶음만 알린다 (같은 묶음은 한 번)
      for (const p of m.patches)
        for (const ep of p.episodes)
          if (ep.alerting && !seenAlert.current.has(ep.key)) {
            seenAlert.current.add(ep.key)
            setAlerts((a) => a + 1)
            setToast(`🔔 ${p.name} · ${ep.items.map((i) => i.label).join(' + ')}`)
          }
      setT(m.t)
      if (m.ended) setEnded(true)
      perf.current = { ...perf.current, simMs: m.simMs, patches: m.patches.length }
      pendingSentAt.current = m.sentAt
    }
    w.postMessage({ type: 'start', n: 500, seed: 7, rate: 1, speed: 4 } satisfies ToWorker)
    return () => w.terminate()
  }, [])

  // 워커가 보낸 순간부터 화면에 반영될 때까지 (실제 갱신 지연)
  useEffect(() => {
    if (pendingSentAt.current === null) return
    const lat = performance.timeOrigin + performance.now() - pendingSentAt.current
    pendingSentAt.current = null
    perf.current = { ...perf.current, latency: [...perf.current.latency, lat].slice(-20) }
  }, [views])

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(id)
  }, [toast])

  const viewList = useMemo(() => [...views.values()], [views])
  const judged = useMemo(() => ({ has: (k: string) => k in verdicts }), [verdicts])
  const order = useMemo(() => rankIds(viewList, judged), [viewList, judged])
  const totals = useMemo(() => {
    let camIncidents = 0
    let camEpisodes = 0
    let live = 0
    for (const v of viewList) {
      if (v.live) live++
      for (const e of v.episodes) {
        if (e.camera) camEpisodes++
        for (const i of e.items) if (i.source === 'CAM') camIncidents++
      }
    }
    return { camIncidents, camEpisodes, live, judged: Object.keys(verdicts).length }
  }, [viewList, verdicts])

  const judge = useCallback((key: string, v: Verdict) => setVerdicts((m) => ({ ...m, [key]: v })), [])
  const judgeCurrent = useCallback((key: string, v: Verdict) => setCurVerdicts((m) => ({ ...m, [key]: v })), [])
  const select = useCallback((id: number) => {
    setSelected(id)
    setFocus(0)
  }, [])

  // 찾기 과제: 고른 응시자를 열면 끝
  useEffect(() => {
    if (!task || selected !== task.target || mode !== task.mode) return
    setResults((r) => ({ ...r, [task.mode]: { clicks: task.clicks, ms: Date.now() - task.startedAt } }))
    setTask(null)
  }, [selected, task, mode])
  useEffect(() => {
    if (!task) return
    const onClick = () => setTask((tk) => tk && { ...tk, clicks: tk.clicks + 1 })
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [task])
  // 과제 동안은 시험 시계를 멈춘다: 찾는 사이 대상의 사건이 끝나 버리면 두 화면을 공정하게 비교할 수 없다
  const taskOn = task !== null
  useEffect(() => {
    if (review) return
    worker.current?.postMessage({ type: 'pause', paused: taskOn } satisfies ToWorker)
  }, [taskOn, review])
  const startTask = () => {
    const target = viewList.filter((v) => v.live).sort((a, b) => (a.live?.startedAt ?? 0) - (b.live?.startedAt ?? 0))[0]
    if (!target) return setToast('지금 기록 중인 응시자가 없습니다. 잠시 뒤 다시 눌러 주세요')
    setSelected(null)
    setTask({ mode, target: target.id, startedAt: Date.now(), clicks: 0 }) // 클릭 세기는 다음 클릭부터 (시작 버튼은 세지 않는다)
  }

  // 단축키: J/K 묶음 이동, 1/2 판단, N 다음 판단 대기 응시자
  const keyState = useRef({ order, views, selected, focus, verdicts })
  useEffect(() => {
    keyState.current = { order, views, selected, focus, verdicts }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return
      const s = keyState.current
      const eps = s.selected === null ? [] : [...(s.views.get(s.selected)?.episodes ?? [])].reverse()
      if (e.key === 'j') setFocus((f) => Math.min(eps.length - 1, f + 1))
      else if (e.key === 'k') setFocus((f) => Math.max(0, f - 1))
      else if ((e.key === '1' || e.key === '2') && eps[s.focus]?.camera) {
        judge(eps[s.focus].key, e.key === '1' ? 'ok' : 'suspect')
        setFocus((f) => Math.min(eps.length - 1, f + 1))
      } else if (e.key === 'n') {
        const next = s.order.find((id) => id !== s.selected && s.views.get(id)?.episodes.some((ep) => ep.camera && !(ep.key in s.verdicts)))
        if (next !== undefined) select(next)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [judge, select])

  const endExam = () => {
    worker.current?.postMessage({ type: 'pause', paused: true } satisfies ToWorker)
    setEnded(true)
    setReview(true)
  }
  const bulkOk = () => {
    const add: Record<string, Verdict> = {}
    for (const v of viewList)
      for (const e of v.episodes)
        if (
          e.camera &&
          !e.open &&
          !e.alerting &&
          !(e.key in verdicts) &&
          e.items.every((i) => i.endedAt !== null && i.endedAt - i.startedAt < SHORT_MS)
        )
          add[e.key] = 'ok'
    setVerdicts((m) => ({ ...m, ...add }))
    setToast(`짧은 묶음 ${Object.keys(add).length}개를 정상으로 처리했습니다`)
  }
  const onRender = useCallback((_id: string, _phase: string, actual: number) => {
    perf.current = { ...perf.current, commitMs: Math.max(perf.current.commitMs, actual) }
  }, [])

  const watchView = watching === null ? undefined : views.get(watching)
  // 사건이 끝나 기록 중이 아니어도 마지막 사건의 증거를 보여 준다
  const watchTarget: EvidenceTarget | null = watchView ? { name: watchView.name, ...(watchView.live ?? lastIncident(watchView)) } : null
  return (
    <div className="flex h-screen flex-col bg-slate-50 text-slate-900">
      <header className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-5 py-3">
        <div>
          <h1 className="text-lg font-bold">감독관 콘솔 대안 시제품 · 실전 회차 실시간</h1>
          <p className="text-xs text-slate-500">
            가짜 응시자 {views.size}명 · 가짜 사건 스트림 · 계산은 Web Worker, 화면은 0.25초마다 바뀐 응시자만 반영
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Segmented
            label="응시자 수"
            items={SIZES}
            value={n}
            fmt={(x) => `${x}명`}
            onChange={(x) => {
              setN(x)
              start(x)
            }}
          />
          <Segmented
            label="속도"
            items={SPEEDS}
            value={speed}
            fmt={(x) => `×${x}`}
            onChange={(x) => {
              setSpeed(x)
              worker.current?.postMessage({ type: 'speed', speed: x } satisfies ToWorker)
            }}
          />
          <button className={`${btn} border-slate-300`} onClick={() => start(n)}>
            처음부터
          </button>
          <button
            className={`${btn} w-[120px] border-indigo-600 bg-indigo-600 text-white disabled:opacity-50`}
            onClick={endExam}
            disabled={review}
          >
            시험 끝내기
          </button>
        </div>
      </header>

      <section className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-5 py-2.5">
        <div role="radiogroup" aria-label="화면" className="flex overflow-hidden rounded-md border border-slate-300">
          {(['alt', 'current'] as const).map((m) => (
            <button key={m} role="radio" aria-checked={mode === m} className={`w-[110px] ${seg(mode === m)}`} onClick={() => setMode(m)}>
              {m === 'alt' ? '대안' : '지금 콘솔'}
            </button>
          ))}
        </div>
        <Stat label="남은 시간" value={fmtClock(Math.max(0, EXAM_MS - t))} />
        <Stat label="기록 중" value={totals.live} tone="text-rose-700" />
        <Stat
          label={mode === 'alt' ? '판단 대기 묶음' : '판단 대기 이벤트'}
          value={mode === 'alt' ? totals.camEpisodes - totals.judged : totals.camIncidents - Object.keys(curVerdicts).length}
          tone="text-amber-700"
        />
        <Stat label="알림음" value={mode === 'alt' ? alerts : totals.camIncidents} />
        {review && mode === 'alt' && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">
              검토 {totals.judged}/{totals.camEpisodes}
            </span>
            <span className="h-1.5 w-32 overflow-hidden rounded-full bg-slate-200">
              <span
                className="block h-full origin-left bg-indigo-600"
                style={{ transform: `scaleX(${totals.camEpisodes ? totals.judged / totals.camEpisodes : 0})` }}
              />
            </span>
            <button className={`${btn} border-slate-300`} onClick={bulkOk}>
              8초 미만 짧은 묶음 일괄 정상
            </button>
          </div>
        )}
        <div className="ml-auto flex items-center gap-2">
          {task ? (
            <span className="rounded-md bg-amber-100 px-3 py-1.5 text-sm text-amber-900">
              과제: 지금 <b>가장 오래 기록 중인 응시자</b>를 찾아 여세요 (시계 멈춤) · 클릭 {Math.max(0, task.clicks)}번
              <button className="ml-2 underline" onClick={() => setTask(null)}>
                그만
              </button>
            </span>
          ) : (
            <button className={`${btn} border-amber-500 bg-amber-50 text-amber-900`} onClick={startTask}>
              찾기 과제 시작 ({mode === 'alt' ? '대안' : '지금 콘솔'})
            </button>
          )}
        </div>
      </section>

      <main className="relative min-h-0 flex-1">
        <Profiler id="console" onRender={onRender}>
          {mode === 'alt' ? (
            <div className="grid h-full min-h-0 grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <div className="flex min-h-0 flex-col border-r border-slate-200">
                <p className="px-4 py-2 text-xs text-slate-500">
                  {review ? '검토 모드: 판단 대기 많은 순' : '봐야 할 순서: 기록 중 → 판단 대기 → 알림 → 최근'} · 전체 {order.length}명 중
                  화면에 보이는 카드만 그림
                </p>
                <div className="min-h-0 flex-1">
                  <Board order={order} views={views} judged={judged} t={t} selected={selected} onSelect={select} onWatch={setWatching} />
                </div>
              </div>
              <Detail
                view={selected === null ? undefined : views.get(selected)}
                t={t}
                verdicts={verdicts}
                focus={focus}
                onFocus={setFocus}
                onJudge={judge}
                onWatch={setWatching}
              />
            </div>
          ) : (
            <CurrentConsole views={views} verdicts={curVerdicts} selected={selected} onSelect={select} onJudge={judgeCurrent} />
          )}
        </Profiler>
        <PerfHud perf={perf} mode={mode} />
        {toast && (
          <div
            role="status"
            className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white shadow-lg"
          >
            {toast}
          </div>
        )}
      </main>

      <Compare totals={totals} alerts={alerts} results={results} n={views.size} ended={ended} />
      {watchTarget && <EvidenceModal target={watchTarget} t={t} onClose={() => setWatching(null)} />}
    </div>
  )
}

function Segmented({
  label,
  items,
  value,
  fmt,
  onChange,
}: {
  label: string
  items: number[]
  value: number
  fmt: (x: number) => string
  onChange: (x: number) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex overflow-hidden rounded-md border border-slate-300">
      {items.map((x) => (
        <button key={x} role="radio" aria-checked={value === x} className={seg(value === x)} onClick={() => onChange(x)}>
          {fmt(x)}
        </button>
      ))}
    </div>
  )
}

function Stat({ label, value, tone = 'text-slate-900' }: { label: string; value: string | number; tone?: string }) {
  return (
    <div className="px-2">
      <p className="text-[11px] text-slate-500">{label}</p>
      <p className={`font-mono text-lg leading-6 font-bold tabular-nums ${tone}`}>{value}</p>
    </div>
  )
}

/** 성능 지표: FPS·가장 긴 프레임은 rAF 로, 갱신 지연은 워커 전송→화면 반영, 커밋은 React Profiler 로 잰다 */
function PerfHud({ perf, mode }: { perf: React.RefObject<Perf>; mode: Mode }) {
  const [s, setS] = useState({ fps: 0, worst: 0, lat: 0, commit: 0, sim: 0, patches: 0, renders: 0, longTasks: 0, hidden: false })
  useEffect(() => {
    let frames = 0
    let worst = 0
    let last = performance.now()
    let raf = 0
    const loop = (now: number) => {
      frames++
      worst = Math.max(worst, now - last)
      last = now
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    let prevRenders = perfCounters.cardRenders + perfCounters.rowRenders
    // 50ms 넘게 메인 스레드를 잡은 작업 (탭이 가려져 FPS 를 못 잴 때도 잡힌다)
    let longTasks = 0
    const po =
      typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes?.includes('longtask')
        ? new PerformanceObserver((l) => (longTasks += l.getEntries().length))
        : null
    po?.observe({ type: 'longtask' })
    const id = setInterval(() => {
      const p = perf.current
      const lat = p.latency.length ? p.latency.reduce((a, b) => a + b, 0) / p.latency.length : 0
      const total = perfCounters.cardRenders + perfCounters.rowRenders
      setS({
        fps: frames,
        worst,
        lat,
        commit: p.commitMs,
        sim: p.simMs,
        patches: p.patches,
        renders: total - prevRenders,
        longTasks,
        hidden: document.hidden,
      })
      prevRenders = total
      longTasks = 0
      perf.current = { ...perf.current, commitMs: 0 } // 1초 창의 최대값만 보여 준다
      frames = 0
      worst = 0
    }, 1000)
    return () => {
      cancelAnimationFrame(raf)
      clearInterval(id)
      po?.disconnect()
    }
  }, [perf])
  const good = (ok: boolean) => (ok ? 'text-emerald-300' : 'text-rose-300')
  return (
    <aside
      aria-label="성능 지표"
      className="pointer-events-none absolute right-3 bottom-3 w-[230px] rounded-lg bg-slate-900/90 p-3 font-mono text-[12px] text-slate-200 shadow-lg"
    >
      <p className="mb-1 font-sans text-[11px] text-slate-400">성능 ({mode === 'alt' ? '대안' : '지금 콘솔'})</p>
      {s.hidden ? (
        <p className="text-amber-300">화면이 가려져 FPS 를 잴 수 없음</p>
      ) : (
        <>
          <Row k="FPS" v={`${s.fps}`} c={good(s.fps >= 55)} />
          <Row k="가장 긴 프레임" v={`${s.worst.toFixed(0)} ms`} c={good(s.worst < 50)} />
        </>
      )}
      <Row k="긴 작업(50ms+)/초" v={`${s.longTasks}`} c={good(s.longTasks === 0)} />
      <Row k="갱신 지연(워커→화면)" v={`${s.lat.toFixed(1)} ms`} c={good(s.lat < 50)} />
      <Row k="가장 긴 커밋/초" v={`${s.commit.toFixed(1)} ms`} c={good(s.commit < 16)} />
      <Row k="렌더된 카드·행/초" v={`${s.renders}`} c="text-slate-200" />
      <Row k="묶음당 바뀐 응시자" v={`${s.patches}`} c="text-slate-200" />
      <Row k="워커 계산/묶음" v={`${s.sim.toFixed(1)} ms`} c="text-slate-200" />
    </aside>
  )
}

function Row({ k, v, c }: { k: string; v: string; c: string }) {
  return (
    <p className="flex justify-between gap-2">
      <span className="text-slate-400">{k}</span>
      <span className={c}>{v}</span>
    </p>
  )
}

function Compare({
  totals,
  alerts,
  results,
  n,
  ended,
}: {
  totals: { camIncidents: number; camEpisodes: number }
  alerts: number
  results: Partial<Record<Mode, TaskResult>>
  n: number
  ended: boolean
}) {
  const found = (r: TaskResult | undefined, fallback: string) =>
    r ? `클릭 ${r.clicks}번 · ${(r.ms / 1000).toFixed(1)}초 (직접 잰 값)` : fallback
  const rows: [string, string, string][] = [
    ['판단할 건수', `${totals.camIncidents}건 (사건마다 하나)`, `${totals.camEpisodes}묶음 (가까운 사건을 묶음) + 짧은 묶음 일괄 처리`],
    ['알림음', `${totals.camIncidents}번 (새 카메라 이벤트마다)`, `${alerts}번 (여러 사람·카메라+브라우저 겹침·30초 넘는 사건만)`],
    [
      '문제 응시자 찾기',
      found(results.current, `표 ${n}행을 훑고 빨간 점 행을 하나씩 열어 확인 (평균 클릭 수 = 이벤트 있는 행 수의 절반)`),
      found(results.alt, '클릭 0번 (맨 위에 있음), 증거 사진까지 1번'),
    ],
    ['화면 갱신', `5초 폴링, 1초마다 표 ${n}행 전체 다시 그림 (가상 스크롤 없음)`, '0.25초 묶음, 바뀐 카드만 다시 그림, 보이는 카드만 DOM'],
    ['계산 위치', '화면(메인 스레드)', 'Web Worker (메인 스레드는 그리기만)'],
    ['시험 뒤 검토', '이벤트 카드마다 마우스 클릭', `검토 진행률 + J/K·1/2·N 단축키${ended ? '' : ' (시험 끝내기 후)'}`],
  ]
  return (
    <details className="border-t border-slate-200 bg-white px-5 py-2" open>
      <summary className="cursor-pointer text-sm font-bold">지금 콘솔과 무엇이 다른가 (같은 가짜 데이터 기준, 실시간 값)</summary>
      <table className="mt-2 w-full text-left text-[13px]">
        <thead className="text-xs text-slate-500">
          <tr>
            <th className="w-32 py-1">항목</th>
            <th className="py-1">지금 콘솔</th>
            <th className="py-1">대안</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([k, cur, alt]) => (
            <tr key={k} className="border-t border-slate-100 align-top">
              <td className="py-1.5 font-medium">{k}</td>
              <td className="py-1.5 pr-4 text-slate-600">{cur}</td>
              <td className="py-1.5 font-medium text-indigo-800">{alt}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}

function lastIncident(v: CandidateView): { label: string; startedAt: number } {
  const item = v.episodes.flatMap((e) => e.items).at(-1)
  return item ? { label: item.label, startedAt: item.startedAt } : { label: '사건 없음', startedAt: 0 }
}
