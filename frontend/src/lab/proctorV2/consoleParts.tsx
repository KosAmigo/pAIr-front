// 콘솔 시제품의 화면 조각: 대안 보드(가상 스크롤 + 바뀐 카드만 다시 그림), 묶음 판단, 지금 콘솔 흉내.
import { memo, useEffect, useRef, useState } from 'react'
import { pendingOf, type CandidateView, type EpisodeView, type Judged } from './consoleSim.ts'

export type Verdict = 'ok' | 'suspect'
export const perfCounters = { cardRenders: 0, rowRenders: 0 }
const sec = (ms: number) => `${Math.max(0, Math.floor(ms / 1000))}초`
const ROW_H = 72
const OVERSCAN = 6

/* ───────── 대안: 위험 순 보드 ───────── */

interface CardProps {
  view: CandidateView
  rank: number
  pending: number
  /** 기록 중일 때만 값이 있다. 나머지 카드는 시간이 흘러도 다시 그리지 않는다 */
  heldSec: number | null
  selected: boolean
  onSelect: (id: number) => void
  onWatch: (id: number) => void
}

const Card = memo(function Card({ view, rank, pending, heldSec, selected, onSelect, onWatch }: CardProps) {
  perfCounters.cardRenders++
  const alerting = view.episodes.some((e) => e.alerting)
  const tone = view.live ? 'border-rose-300 bg-rose-50' : pending ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white'
  const status = view.live
    ? `기록 중 · ${view.live.label} · ${heldSec}초째`
    : pending
      ? `판단 대기 ${pending}묶음`
      : view.events
        ? '모두 판단함'
        : '이상 없음'
  return (
    <div className={`mx-3 flex h-[64px] items-center gap-3 rounded-lg border px-3 ${tone} ${selected ? 'ring-2 ring-indigo-500' : ''}`}>
      <span className="w-8 text-right font-mono text-xs text-slate-400 tabular-nums">{rank}</span>
      <button className="min-w-0 flex-1 text-left" onClick={() => onSelect(view.id)}>
        <span className="block truncate font-medium">
          {view.name} {alerting && <span aria-label="알림 묶음 있음">🔔</span>}
        </span>
        <span
          className={`block truncate text-xs ${view.live ? 'font-semibold text-rose-700' : pending ? 'text-amber-800' : 'text-emerald-700'}`}
        >
          {status}
        </span>
      </button>
      {view.live && (
        <button
          className="rounded-md border border-rose-400 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700"
          onClick={() => onWatch(view.id)}
        >
          증거 보기
        </button>
      )}
    </div>
  )
})

interface BoardProps {
  order: number[]
  views: ReadonlyMap<number, CandidateView>
  judged: Judged
  t: number
  selected: number | null
  onSelect: (id: number) => void
  onWatch: (id: number) => void
}

/** 고정 높이 가상 스크롤: 보이는 카드(+여유분)만 DOM 에 둔다 */
export function Board({ order, views, judged, t, selected, onSelect, onWatch }: BoardProps) {
  const [scrollTop, setScrollTop] = useState(0)
  const [height, setHeight] = useState(600)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setHeight(el.clientHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const first = Math.max(0, Math.floor(scrollTop / ROW_H) - OVERSCAN)
  const last = Math.min(order.length, Math.ceil((scrollTop + height) / ROW_H) + OVERSCAN)
  return (
    <div ref={box} className="relative h-full overflow-auto" onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}>
      <div style={{ height: order.length * ROW_H }} />
      {order.slice(first, last).map((id, k) => {
        const v = views.get(id)
        if (!v) return null
        const i = first + k
        return (
          <div
            key={id}
            className="absolute inset-x-0 top-0 transition-transform duration-200 motion-reduce:transition-none"
            style={{ transform: `translateY(${i * ROW_H + 4}px)` }}
          >
            <Card
              view={v}
              rank={i + 1}
              pending={pendingOf(v, judged)}
              heldSec={v.live ? Math.floor((t - v.live.startedAt) / 1000) : null}
              selected={selected === id}
              onSelect={onSelect}
              onWatch={onWatch}
            />
          </div>
        )
      })}
    </div>
  )
}

/* ───────── 대안: 묶음 판단 ───────── */

interface DetailProps {
  view: CandidateView | undefined
  t: number
  verdicts: Readonly<Record<string, Verdict>>
  focus: number
  onFocus: (i: number) => void
  onJudge: (key: string, v: Verdict) => void
  onWatch: (id: number) => void
}

export function Detail({ view, t, verdicts, focus, onFocus, onJudge, onWatch }: DetailProps) {
  if (!view) return <p className="p-6 text-sm text-slate-400">왼쪽에서 응시자를 고르세요. N 을 누르면 다음 판단 대기 응시자로 갑니다.</p>
  const eps = [...view.episodes].reverse()
  const done = eps.filter((e) => e.camera && verdicts[e.key]).length
  const total = eps.filter((e) => e.camera).length
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
        <h3 className="font-bold">{view.name}</h3>
        <span className="text-xs text-slate-500">
          검토 {done}/{total} 묶음
        </span>
        {view.live && (
          <button className="ml-auto rounded-md bg-rose-600 px-3 py-1 text-xs font-semibold text-white" onClick={() => onWatch(view.id)}>
            증거 사진 보기
          </button>
        )}
      </div>
      <ul className="flex-1 overflow-auto p-4 text-sm">
        {eps.map((ep, i) => (
          <EpisodeCard
            key={ep.key}
            ep={ep}
            t={t}
            focused={i === focus}
            verdict={verdicts[ep.key]}
            onJudge={onJudge}
            onFocus={() => onFocus(i)}
          />
        ))}
        {eps.length === 0 && <li className="text-slate-400">사건 없음</li>}
      </ul>
    </div>
  )
}

function EpisodeCard({
  ep,
  t,
  focused,
  verdict,
  onJudge,
  onFocus,
}: {
  ep: EpisodeView
  t: number
  focused: boolean
  verdict: Verdict | undefined
  onJudge: (key: string, v: Verdict) => void
  onFocus: () => void
}) {
  const end = Math.max(...ep.items.map((i) => i.endedAt ?? t))
  const span = Math.max(1000, end - ep.startedAt)
  return (
    <li
      onClick={onFocus}
      className={`mb-3 rounded-lg border p-3 ${focused ? 'border-indigo-500 shadow' : 'border-slate-200'} ${verdict ? 'opacity-60' : ''}`}
    >
      <div className="flex items-center gap-2">
        <span className="font-mono text-xs text-slate-400 tabular-nums">{fmtClock(ep.startedAt)}</span>
        <span className="font-semibold">{ep.items.length > 1 ? `사건 ${ep.items.length}개 묶음` : ep.items[0].label}</span>
        {ep.alerting && <span className="rounded-sm bg-rose-100 px-1.5 text-xs font-semibold text-rose-700">🔔 알림</span>}
        {ep.open && <span className="rounded-sm bg-rose-600 px-1.5 text-xs font-semibold text-white">진행 중</span>}
        <span className="ml-auto">
          {ep.camera ? (
            <VerdictButtons value={verdict} onChange={(v) => onJudge(ep.key, v)} />
          ) : (
            <span className="text-xs text-slate-400">브라우저 이력</span>
          )}
        </span>
      </div>
      <div className="relative mt-3 h-4 rounded bg-slate-100" aria-hidden>
        {ep.items.map((i) =>
          i.source === 'CAM' ? (
            <span
              key={i.id}
              className="absolute inset-y-0.5 rounded bg-rose-400"
              style={{
                left: `${((i.startedAt - ep.startedAt) / span) * 100}%`,
                width: `${Math.max(1.5, (((i.endedAt ?? t) - i.startedAt) / span) * 100)}%`,
              }}
            />
          ) : (
            <span
              key={i.id}
              className="absolute top-1/2 size-2.5 -translate-y-1/2 rounded-full bg-indigo-600"
              style={{ left: `${((i.startedAt - ep.startedAt) / span) * 100}%` }}
            />
          ),
        )}
      </div>
      <ul className="mt-2 space-y-0.5 text-xs text-slate-600">
        {ep.items.map((i) => (
          <li key={i.id}>
            {fmtClock(i.startedAt)} · {i.label} ·{' '}
            {i.source === 'BROWSER'
              ? '순간'
              : i.endedAt === null
                ? `진행 중 ${sec(t - i.startedAt)}`
                : `${sec(i.endedAt - i.startedAt)} 동안`}
          </li>
        ))}
      </ul>
    </li>
  )
}

export function VerdictButtons({ value, onChange }: { value: Verdict | undefined; onChange: (v: Verdict) => void }) {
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

export function fmtClock(ms: number): string {
  const s = Math.floor(ms / 1000)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

/* ───────── 지금 콘솔 흉내: 5초 폴링, 고정 순서 표 전체, 이벤트 한 건씩 판단 ───────── */

const POLL_MS = 5000

interface CurrentProps {
  views: ReadonlyMap<number, CandidateView>
  verdicts: Readonly<Record<string, Verdict>>
  selected: number | null
  onSelect: (id: number) => void
  onJudge: (key: string, v: Verdict) => void
}

export function CurrentConsole({ views, verdicts, selected, onSelect, onJudge }: CurrentProps) {
  const latest = useRef(views)
  useEffect(() => {
    latest.current = views
  }, [views])
  const [snap, setSnap] = useState(views)
  const [polledAt, setPolledAt] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => {
      setSnap(latest.current)
      setPolledAt(Date.now())
    }, POLL_MS)
    return () => clearInterval(id)
  }, [])
  // 지금 Live 탭은 남은 시간(now)을 1초마다 갱신하면서 같은 컴포넌트 안의 응시자 표도 다시 그린다
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setTick((x) => x + 1), 1000)
    return () => clearInterval(id)
  }, [])
  const sel = selected === null ? undefined : snap.get(selected)
  const events = sel ? sel.episodes.flatMap((e) => e.items).sort((a, b) => a.startedAt - b.startedAt) : []
  return (
    <div className="grid h-full min-h-0 grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="min-h-0 overflow-auto border-r border-slate-200">
        <p className="sticky top-0 z-[1] bg-white px-4 py-2 text-xs text-slate-500">
          {new Date(polledAt).toLocaleTimeString('ko-KR', { hour12: false })} 갱신 · 5초 폴링, 1초마다 표 전체를 다시 그림
        </p>
        <CurrentTable snap={snap} tick={tick} selected={selected} onSelect={onSelect} />
      </div>
      <div className="min-h-0 overflow-auto p-4 text-sm">
        {!sel && <p className="text-slate-400">응시자 행을 눌러 감독 기록을 여세요.</p>}
        {sel && (
          <h3 className="mb-3 font-bold">
            감독 기록 · {sel.name} · 이벤트 {events.length}건
          </h3>
        )}
        {events.map((i) => {
          const key = `${sel?.id}-${i.id}`
          return (
            <div key={key} className="mb-2 flex items-center gap-3 rounded-md border border-slate-200 px-3 py-2">
              <span className="w-12 font-mono text-xs text-slate-400 tabular-nums">{fmtClock(i.startedAt)}</span>
              <span className="flex-1">{i.label}</span>
              {i.source === 'CAM' ? (
                <VerdictButtons value={verdicts[key]} onChange={(v) => onJudge(key, v)} />
              ) : (
                <span className="text-xs text-slate-400">이력</span>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

interface TableProps {
  snap: ReadonlyMap<number, CandidateView>
  tick: number
  selected: number | null
  onSelect: (id: number) => void
}

/** 표는 폴링·1초 시계·선택이 바뀔 때만 다시 그린다 (대안 쪽 0.25초 갱신에 끌려가지 않게: 공정한 비교) */
const CurrentTable = memo(function CurrentTable({ snap, selected, onSelect }: TableProps) {
  return (
    <table className="w-full text-sm">
      <tbody>
        {[...snap.values()].map((v) => (
          <CurrentRow key={v.id} v={v} selected={selected === v.id} onSelect={onSelect} />
        ))}
      </tbody>
    </table>
  )
})

/** 지금 콘솔 표의 한 행. 표가 다시 그려지면 전부 다시 그린다 (메모 없음) */
function CurrentRow({ v, selected, onSelect }: { v: CandidateView; selected: boolean; onSelect: (id: number) => void }) {
  perfCounters.rowRenders++
  return (
    <tr
      onClick={() => onSelect(v.id)}
      className={`cursor-pointer border-b border-slate-100 ${selected ? 'bg-indigo-50' : 'hover:bg-slate-50'}`}
    >
      <td className="w-12 px-4 py-2 font-mono text-xs text-slate-400">{v.id}</td>
      <td className="py-2 font-medium">{v.name}</td>
      <td className="py-2 text-slate-500">응시 중</td>
      <td className="px-4 py-2 text-right">
        {v.events > 0 && <span className="rounded-full bg-rose-600 px-2 py-0.5 text-xs font-semibold text-white">● {v.events}</span>}
      </td>
    </tr>
  )
}
