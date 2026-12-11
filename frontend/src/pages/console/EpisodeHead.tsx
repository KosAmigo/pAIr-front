// 감독 패널의 구간 머리줄(가까이 이어진 이벤트를 한 번에 판단)과 키보드 판단(J/K 이동, 1 문제 없음, 2 부정 의심).
import { useEffect, useRef } from 'react'
import { BellRing } from 'lucide-react'
import { cx } from '../../components/cx'
import type { EventReview, ProctorEventView } from '../../consoleApi'
import type { Episode } from './episodes'

const sec = (ms: number) => `${Math.max(1, Math.round(ms / 1000))}초`

export function EpisodeHead({
  ep,
  time,
  focused,
  canReview,
  onReview,
}: {
  ep: Episode<ProctorEventView>
  time: string
  focused: boolean
  canReview: boolean
  onReview: (r: EventReview) => void
}) {
  const browser = ep.events.length - ep.camera.length
  const reviewed = ep.camera.length > 0 && ep.open === 0 ? ep.camera[0].review : null
  return (
    <li
      className={cx(
        'flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-[13px]',
        focused ? 'border-brand bg-brand-dim' : 'border-line bg-panel-raised',
      )}
    >
      {ep.alerting && <BellRing size={14} className="text-alert" aria-label="알림 구간" />}
      <span className="font-semibold text-text">구간 안 이벤트 {ep.events.length}건</span>
      <span className="tnum font-mono text-[12px] text-text-muted">
        {time} · {sec(ep.endedAt - ep.startedAt)} · 카메라 {ep.camera.length}
        {browser > 0 && ` · 브라우저 ${browser}`}
      </span>
      {canReview && ep.camera.length > 0 && (
        <span className="ml-auto flex gap-1.5">
          {(
            [
              ['OK', '구간 문제 없음', 'border-signal/40 text-signal'],
              ['SUSPECT', '구간 부정 의심', 'border-alert/40 text-alert'],
            ] as const
          ).map(([r, label, tone]) => (
            <button
              key={r}
              type="button"
              aria-pressed={reviewed === r}
              onClick={() => onReview(r)}
              className={cx(
                'h-7 rounded-md border bg-panel px-2.5 text-[12px] font-semibold',
                tone,
                reviewed === r && 'ring-2 ring-current',
              )}
            >
              {label}
            </button>
          ))}
        </span>
      )}
    </li>
  )
}

const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))

/** J/K 로 구간 사이를 오가고 1/2 로 판단한다 (글을 쓰는 중에는 무시). 판단하면 다음 구간으로 넘어간다 */
export function useEpisodeKeys({
  episodes,
  focus,
  setFocus,
  onReview,
  enabled,
}: {
  episodes: readonly Episode<ProctorEventView>[]
  focus: number | null
  setFocus: (key: number) => void
  onReview: (ep: Episode<ProctorEventView>, r: EventReview) => void
  enabled: boolean
}) {
  const latest = useRef({ episodes, focus, setFocus, onReview })
  useEffect(() => {
    latest.current = { episodes, focus, setFocus, onReview }
  })
  useEffect(() => {
    if (!enabled) return
    const onKey = (ev: KeyboardEvent) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || typing(ev.target)) return
      const { episodes: eps, focus: f, setFocus: go, onReview: judge } = latest.current
      if (!eps.length) return
      const at = Math.max(
        -1,
        eps.findIndex((ep) => ep.events.some((e) => e.id === f)),
      )
      const move = (i: number) => {
        const ep = eps[Math.min(eps.length - 1, Math.max(0, i))]
        go(ep.key)
        document.getElementById(`ev-${ep.key}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      }
      const key = ev.key.toLowerCase()
      if (key === 'j') move(at + 1)
      else if (key === 'k') move(at - 1)
      else if ((key === '1' || key === '2') && at >= 0 && eps[at].camera.length) {
        judge(eps[at], key === '1' ? 'OK' : 'SUSPECT')
        move(at + 1)
      } else return
      ev.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled])
}
