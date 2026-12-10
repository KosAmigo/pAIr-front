import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Info, OctagonAlert, X, type LucideIcon } from 'lucide-react'
import type { AnnouncementLevel } from '../api'
import { activeAnnouncementsQuery } from '../data/announcements'
import { cx } from './cx'

const LEVEL: Record<AnnouncementLevel, { icon: LucideIcon; cls: string }> = {
  INFO: { icon: Info, cls: 'border-line bg-panel text-text' },
  WARNING: { icon: AlertTriangle, cls: 'border-amber-300 bg-amber-50 text-amber-900' },
  ERROR: { icon: OctagonAlert, cls: 'border-red-300 bg-red-50 text-red-900' },
}
const CLOSED_KEY = 'pair.closedAnnouncements'

const readClosed = (): number[] => {
  try {
    return JSON.parse(sessionStorage.getItem(CLOSED_KEY) ?? '[]') as number[]
  } catch {
    return []
  }
}

/** 화면 위에 띄우는 장애·점검 공지. 닫으면 이 탭에서만 숨기고(새 탭·새 공지는 다시 보인다) 서버 공지는 그대로 둔다 */
export function AnnouncementBanner() {
  const { data } = useQuery(activeAnnouncementsQuery)
  const [closed, setClosed] = useState(readClosed)
  const shown = (data ?? []).filter((a) => !closed.includes(a.id))
  if (shown.length === 0) return null
  const close = (id: number) => {
    const next = [...closed, id]
    setClosed(next)
    try {
      sessionStorage.setItem(CLOSED_KEY, JSON.stringify(next))
    } catch {
      // 저장소를 못 써도 이번 화면에서는 닫힌다
    }
  }
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[900] mx-auto flex max-w-[calc(100vw-24px)] flex-col items-center gap-2">
      {shown.map((a) => {
        const { icon: Icon, cls } = LEVEL[a.level]
        return (
          <div
            key={a.id}
            role={a.level === 'ERROR' ? 'alert' : 'status'}
            className={cx('pointer-events-auto flex w-fit max-w-full items-center gap-2.5 rounded-lg border px-4 py-2.5 shadow-lg', cls)}
          >
            <Icon size={16} aria-hidden className="shrink-0" />
            <p className="text-[14px] leading-5">{a.message}</p>
            <button
              type="button"
              aria-label="공지 닫기"
              onClick={() => close(a.id)}
              className="-mr-1 inline-flex size-6 shrink-0 items-center justify-center rounded hover:bg-black/5"
            >
              <X size={14} aria-hidden />
            </button>
          </div>
        )
      })}
    </div>
  )
}
