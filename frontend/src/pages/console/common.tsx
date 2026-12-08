import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { MoreHorizontal, X } from 'lucide-react'
import { cx } from '../../components/cx'
import { Button } from '../../components/ui'
import type { ConsoleTaskSummary } from '../../consoleApi'
import { isClosed, TAB_LABEL, tabOf } from '../../data/taskBoard'

/** 메뉴 한 줄의 대략적인 높이(px). 아래 공간이 모자랄 때 위로 열지 정하는 데만 쓴다 */
const MENU_ITEM_HEIGHT = 40
const MENU_GAP = 4

type MenuPos = { right: number; top?: number; bottom?: number }

export function RowMenu({
  label,
  items,
}: {
  label: string
  items: { text: string; onClick: () => void; danger?: boolean; disabled?: boolean }[]
}) {
  const [pos, setPos] = useState<MenuPos | null>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const open = pos !== null

  useEffect(() => {
    if (!open) return
    const close = () => setPos(null)
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (!buttonRef.current?.contains(target) && !menuRef.current?.contains(target)) close()
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    // 메뉴는 화면 기준(fixed)으로 띄우므로, 스크롤·크기 변경 때는 위치가 어긋나기 전에 닫는다
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  const toggle = () => {
    if (open) return setPos(null)
    const rect = buttonRef.current?.getBoundingClientRect()
    if (!rect) return
    const right = window.innerWidth - rect.right
    const needed = items.length * MENU_ITEM_HEIGHT + 8
    // 아래 공간이 모자라면 위로 연다. 표가 컨테이너에 잘려도 body 로 띄워서 보인다
    const opensUp = rect.bottom + MENU_GAP + needed > window.innerHeight && rect.top > needed
    setPos(opensUp ? { right, bottom: window.innerHeight - rect.top + MENU_GAP } : { right, top: rect.bottom + MENU_GAP })
  }

  return (
    <div className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
        className="inline-flex size-8 items-center justify-center rounded-md text-text-muted hover:bg-panel-raised hover:text-text"
      >
        <MoreHorizontal size={18} aria-hidden />
      </button>
      {pos &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{ position: 'fixed', right: pos.right, top: pos.top, bottom: pos.bottom }}
            className="fade-in z-50 min-w-40 rounded-md border border-line bg-panel p-1 shadow-modal"
            onClick={(e) => e.stopPropagation()}
          >
            {items.map((it) => (
              <button
                key={it.text}
                type="button"
                role="menuitem"
                disabled={it.disabled}
                onClick={() => {
                  setPos(null)
                  it.onClick()
                }}
                className={cx(
                  'flex w-full rounded-sm px-3 py-2 text-left text-[14px] hover:bg-panel-raised disabled:cursor-not-allowed disabled:opacity-40',
                  it.danger ? 'text-alert' : 'text-text',
                )}
              >
                {it.text}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  )
}

const MODAL_WIDTH = { md: 'max-w-[480px]', wide: 'max-w-[1040px]' } as const

export function Modal({
  title,
  children,
  onClose,
  actions,
  size = 'md',
}: {
  title: string
  children: ReactNode
  onClose: () => void
  actions: ReactNode
  /** wide: 사진을 옆에 두고 보는 넓은 창 */ size?: keyof typeof MODAL_WIDTH
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  // 본문 영역(main, z-10 쌓임 맥락) 안에 그리면 상단 바(z-20)가 모달 위로 겹친다. body 로 꺼내 화면 맨 위에 띄운다
  return createPortal(
    <div className="fade-in fixed inset-0 z-50 flex items-center justify-center bg-text/30 p-6" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        onMouseDown={(e) => e.stopPropagation()}
        className={cx('max-h-full w-full overflow-y-auto rounded-lg border border-line bg-panel shadow-modal', MODAL_WIDTH[size])}
      >
        <div className="flex items-start justify-between gap-3 px-6 pt-6">
          <h2 id="modal-title" className="text-h2 font-semibold text-text">
            {title}
          </h2>
          {/* 아래 버튼(actions)이 없는 보기 전용 창도 닫을 수 있게 항상 둔다 */}
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="-mr-2 -mt-1 rounded-md p-1.5 text-text-muted transition-colors hover:bg-panel-raised hover:text-text"
          >
            <X size={18} aria-hidden />
          </button>
        </div>
        <div className="px-6 pt-3 pb-6 text-[15px] leading-6 text-text-muted">{children}</div>
        {actions != null && <div className="flex justify-end gap-2 border-t border-line px-6 py-4">{actions}</div>}
      </div>
    </div>,
    document.body,
  )
}

export function ConfirmModal({
  title,
  body,
  confirm,
  danger,
  disabled,
  error,
  onConfirm,
  onClose,
}: {
  title: string
  body: ReactNode
  confirm: string
  danger?: boolean
  disabled?: boolean
  error?: string | null
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      actions={
        <>
          {/* 위험 동작은 기본 포커스를 취소에 둔다(Enter 로 실수로 지우지 않게) */}
          <Button variant="ghost" autoFocus={danger} onClick={onClose}>
            취소
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} disabled={disabled} onClick={onConfirm}>
            {confirm}
          </Button>
        </>
      }
    >
      {body}
      {error && (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-alert/30 bg-alert/8 px-3 py-2 text-[14px] leading-6 font-semibold break-keep text-alert"
        >
          {error}
        </p>
      )}
    </Modal>
  )
}

const STATUS = {
  draft: { cls: 'bg-caution/10 text-caution', dot: 'bg-caution' },
  public: { cls: 'bg-brand-dim text-brand', dot: 'bg-brand' },
  private: { cls: 'bg-text/8 text-text', dot: 'bg-text' },
}
const STATUS_STAGE = {
  draft: { cls: 'bg-stage-caution/15 text-stage-caution', dot: 'bg-stage-caution' },
  public: { cls: 'bg-stage-brand/12 text-stage-brand', dot: 'bg-stage-brand' },
  private: { cls: 'bg-stage-text/8 text-stage-text', dot: 'bg-stage-text' },
}
export function TaskStatusBadge({ task, stage }: { task: Pick<ConsoleTaskSummary, 'status' | 'usage'>; stage?: boolean }) {
  const tab = tabOf(task)
  const s = (stage ? STATUS_STAGE : STATUS)[tab]
  return (
    <span className={cx('inline-flex h-[22px] items-center gap-1.5 rounded-sm px-2 text-[13px] font-semibold', s.cls)}>
      <span className={cx('size-1.5 rounded-full', s.dot)} aria-hidden />
      {TAB_LABEL[tab]}
      {isClosed(task) && <span className="font-medium opacity-80">(내림)</span>}
    </span>
  )
}
