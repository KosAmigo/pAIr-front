import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCheck } from 'lucide-react'
import { cx } from './cx'
import { notificationsApi, notificationsQuery } from '../data/notifications'
import { badgeText, bellLabel, internalLink, normalizeList, relativeTime, type AppNotification } from '../data/notificationView'
import { queryKeys } from '../data/queryKeys'
import { PushToggle } from './PushToggle'

/** 콘솔 상단바의 알림 종: 안 읽은 수 배지, 누르면 알림 목록 패널(Esc·바깥 클릭·포커스 이탈로 닫힘) */
export function NotificationBell() {
  const nav = useNavigate()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const q = useQuery(notificationsQuery())
  const { items, unreadCount } = normalizeList(q.data)
  const refresh = () => qc.invalidateQueries({ queryKey: queryKeys.notifications })
  const readOne = useMutation({ mutationFn: notificationsApi.read, onSettled: refresh })
  const readAll = useMutation({ mutationFn: notificationsApi.readAll, onSettled: refresh })

  const close = (returnFocus: boolean) => {
    setOpen(false)
    if (returnFocus) buttonRef.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    panelRef.current?.focus()
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const openItem = async (n: AppNotification) => {
    if (!n.readAt) {
      try {
        await readOne.mutateAsync(n.id)
      } catch {
        /* 읽음 표시가 실패해도 이동은 막지 않는다. 다음 새로고침 때 다시 안 읽음으로 보인다 */
      }
    }
    close(false)
    const to = internalLink(n.link)
    if (to) nav(to)
  }

  const now = q.dataUpdatedAt || 0
  return (
    <div
      ref={wrapRef}
      className="relative"
      onBlur={(e) => {
        // 키보드로 패널 밖으로 나가면 닫는다 (패널 안 이동이나 창 전환은 유지)
        if (open && e.relatedTarget && !wrapRef.current?.contains(e.relatedTarget as Node)) setOpen(false)
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={bellLabel(unreadCount)}
        title="알림"
        className="relative flex size-8 items-center justify-center rounded-full text-text-muted transition-colors outline-none hover:bg-panel-raised hover:text-text focus-visible:ring-4 focus-visible:ring-brand/30"
      >
        <Bell size={18} strokeWidth={1.75} aria-hidden />
        {unreadCount > 0 && (
          <span
            data-testid="bell-badge"
            aria-hidden
            className="tnum absolute -top-1 -right-1 flex h-4 w-[18px] items-center justify-center rounded-full bg-brand font-mono text-[10px] leading-none font-semibold text-on-accent"
          >
            {badgeText(unreadCount)}
          </span>
        )}
      </button>
      {open && (
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-label="알림"
          tabIndex={-1}
          className="fade-in absolute top-10 right-0 z-50 flex max-h-[440px] w-[360px] flex-col rounded-md border border-line bg-panel shadow-modal outline-none"
        >
          <div className="flex h-11 shrink-0 items-center justify-between border-b border-line px-4">
            <p className="text-[15px] font-semibold text-text">알림</p>
            <button
              type="button"
              onClick={() => readAll.mutate()}
              disabled={unreadCount === 0 || readAll.isPending}
              className="flex h-7 w-[84px] items-center justify-center gap-1 rounded-sm text-[13px] font-medium text-brand outline-none hover:bg-brand-dim focus-visible:ring-4 focus-visible:ring-brand/30 disabled:text-text-faint disabled:hover:bg-transparent"
            >
              <CheckCheck size={14} aria-hidden /> 모두 읽음
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <Body
              loading={q.isPending}
              failed={q.isError && !q.data}
              items={items}
              now={now}
              onOpen={openItem}
              onRetry={() => void q.refetch()}
            />
          </div>
          <PushToggle />
        </div>
      )}
    </div>
  )
}

function Body({
  loading,
  failed,
  items,
  now,
  onOpen,
  onRetry,
}: {
  loading: boolean
  failed: boolean
  items: AppNotification[]
  now: number
  onOpen: (n: AppNotification) => void
  onRetry: () => void
}) {
  if (loading)
    return (
      <p role="status" className="px-4 py-8 text-center text-[14px] text-text-muted">
        불러오는 중…
      </p>
    )
  if (failed) {
    return (
      <div role="alert" className="flex flex-col items-center gap-2 px-4 py-8 text-center">
        <p className="text-[14px] text-text">알림을 불러오지 못했습니다.</p>
        <button
          type="button"
          onClick={onRetry}
          className="h-8 rounded-sm border border-line px-3 text-[13px] text-text outline-none hover:bg-panel-raised focus-visible:ring-4 focus-visible:ring-brand/30"
        >
          다시 시도
        </button>
      </div>
    )
  }
  if (items.length === 0) return <p className="px-4 py-8 text-center text-[14px] text-text-muted">새 알림이 없습니다.</p>
  return (
    <ul>
      {items.map((n) => (
        <li key={n.id} className="border-b border-line/60 last:border-b-0">
          <button
            type="button"
            onClick={() => onOpen(n)}
            className="flex w-full items-start gap-2.5 px-4 py-3 text-left outline-none hover:bg-panel-raised focus-visible:bg-panel-raised focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-inset"
          >
            <span aria-hidden className={cx('mt-1.5 size-2 shrink-0 rounded-full', n.readAt ? 'bg-transparent' : 'bg-brand')} />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className={cx('truncate text-[14px] text-text', n.readAt ? 'font-medium' : 'font-semibold')}>
                  {n.readAt ? null : <span className="sr-only">안 읽음, </span>}
                  {n.title}
                </span>
                <time dateTime={n.createdAt} className="shrink-0 text-[12px] text-text-faint">
                  {relativeTime(n.createdAt, now)}
                </time>
              </span>
              <span className="mt-0.5 line-clamp-3 block text-[13px] leading-snug text-text-muted">{n.body}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
