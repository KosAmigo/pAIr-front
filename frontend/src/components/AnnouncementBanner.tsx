import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, CircleHelp, Info, Megaphone, OctagonAlert, X, type LucideIcon } from 'lucide-react'
import type { Announcement } from '../api'
import { activeAnnouncementsQuery } from '../data/announcements'
import { cx } from './cx'

const LEVEL: Record<Announcement['level'], { icon: LucideIcon; cls: string }> = {
  INFO: { icon: Info, cls: 'border-line bg-panel text-text' },
  WARNING: { icon: AlertTriangle, cls: 'border-amber-300 bg-amber-50 text-amber-900' },
  ERROR: { icon: OctagonAlert, cls: 'border-red-300 bg-red-50 text-red-900' },
}
const CLOSED_KEY = 'pair.closedAnnouncements'
/** 카드가 뜬 뒤 스스로 사라지기까지의 시간. 마우스를 올려 두면 멈춘다 */
const AUTO_HIDE_MS = 10_000

/** 실전 응시 중(/exam/<회차>)과 휴대폰 감독 화면에는 띄우지 않는다. 감독관 알림과 섞이거나 화면을 가리면 안 된다 */
const HIDDEN_PATH = /^\/exam\/(?!new$)[^/]+$|^\/proctor\//

const readClosed = (): number[] => {
  try {
    return JSON.parse(sessionStorage.getItem(CLOSED_KEY) ?? '[]') as number[]
  } catch {
    return []
  }
}

/**
 * 모든 화면 오른쪽 아래에 떠 있는 공지 단추와 알림 카드.
 * 새 공지는 카드로 뜨고 10초 뒤(또는 X)에 사라지지만, 진행 중인 공지는 동그란 단추를 눌러 언제든 다시 볼 수 있다.
 * 카드를 닫은 기록은 이 탭에만 남고(새 탭·새 공지는 다시 카드로 뜬다) 서버의 공지는 그대로 둔다.
 */
export function AnnouncementBanner() {
  const { pathname } = useLocation()
  const hidden = HIDDEN_PATH.test(pathname)
  const { data } = useQuery(activeAnnouncementsQuery)
  const [closed, setClosed] = useState(readClosed)
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const active = data ?? []
  const cards = open ? [] : active.filter((a) => !closed.includes(a.id))

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const close = (id: number) => {
    const next = [...closed, id]
    setClosed(next)
    try {
      sessionStorage.setItem(CLOSED_KEY, JSON.stringify(next))
    } catch {
      // 저장소를 못 써도 이번 화면에서는 닫힌다
    }
  }
  const hasError = active.some((a) => a.level === 'ERROR')
  if (hidden) return null
  return (
    <div
      ref={wrapRef}
      className="pointer-events-none fixed right-4 bottom-4 z-[900] flex w-[360px] max-w-[calc(100vw-32px)] flex-col items-end gap-2"
    >
      {cards.map((a) => (
        <AnnouncementCard key={a.id} announcement={a} onClose={() => close(a.id)} />
      ))}
      {open && <AnnouncementPanel id={panelId} items={active} />}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={active.length > 0 ? `공지 ${active.length}건 보기` : '공지 보기'}
        title="공지"
        className="pointer-events-auto relative flex size-11 items-center justify-center rounded-full border border-line bg-panel text-text-muted shadow-lg transition-colors outline-none hover:bg-panel-raised hover:text-text focus-visible:ring-4 focus-visible:ring-brand/30"
      >
        <Megaphone size={18} strokeWidth={1.75} aria-hidden />
        {active.length > 0 && (
          <span
            aria-hidden
            className={cx(
              'tnum absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[10px] leading-none font-semibold text-white',
              hasError ? 'bg-red-600' : 'bg-brand',
            )}
          >
            {active.length}
          </span>
        )}
      </button>
    </div>
  )
}

function AnnouncementPanel({ id, items }: { id: string; items: Announcement[] }) {
  return (
    <div
      id={id}
      role="dialog"
      aria-label="공지"
      className="fade-in pointer-events-auto flex max-h-[360px] w-full flex-col rounded-md border border-line bg-panel shadow-modal"
    >
      <p className="flex h-11 shrink-0 items-center border-b border-line px-4 text-[15px] font-semibold text-text">공지</p>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {items.length === 0 ? (
          <p className="px-4 py-8 text-center text-[14px] text-text-muted">진행 중인 공지가 없습니다.</p>
        ) : (
          <ul>
            {items.map((a) => {
              const { icon: Icon, cls } = LEVEL[a.level]
              return (
                <li key={a.id} className="flex items-start gap-2.5 border-b border-line/60 px-4 py-3 last:border-b-0">
                  <span className={cx('mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border', cls)}>
                    <Icon size={13} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] leading-5 text-text">{a.message}</span>
                    <time dateTime={a.createdAt} className="mt-0.5 block text-[12px] text-text-faint">
                      {new Date(a.createdAt).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })}
                    </time>
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <Link
        to="/help"
        className="flex h-10 shrink-0 items-center justify-center gap-1.5 border-t border-line text-[13px] font-medium text-text-muted hover:text-text"
      >
        <CircleHelp size={14} aria-hidden /> 도움말과 FAQ
      </Link>
    </div>
  )
}

function AnnouncementCard({ announcement: a, onClose }: { announcement: Announcement; onClose: () => void }) {
  const { icon: Icon, cls } = LEVEL[a.level]
  const [hovered, setHovered] = useState(false)
  const onCloseRef = useRef(onClose)
  // 다른 카드가 닫혀 부모가 다시 그려져도 이 카드의 10초가 처음부터 다시 세어지지 않게, 최신 닫기 함수만 ref 에 둔다
  useEffect(() => {
    onCloseRef.current = onClose
  })
  useEffect(() => {
    if (hovered) return
    const timer = setTimeout(() => onCloseRef.current(), AUTO_HIDE_MS)
    return () => clearTimeout(timer)
  }, [hovered])
  return (
    <div
      role={a.level === 'ERROR' ? 'alert' : 'status'}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={cx('fade-in pointer-events-auto flex w-full items-start gap-2.5 rounded-lg border px-4 py-3 shadow-lg', cls)}
    >
      <Icon size={16} aria-hidden className="mt-0.5 shrink-0" />
      <p className="min-w-0 flex-1 text-[14px] leading-5">{a.message}</p>
      <button
        type="button"
        aria-label="공지 닫기"
        onClick={onClose}
        className="-mr-1 inline-flex size-6 shrink-0 items-center justify-center rounded hover:bg-black/5"
      >
        <X size={14} aria-hidden />
      </button>
    </div>
  )
}
