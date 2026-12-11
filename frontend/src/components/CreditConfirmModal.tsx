import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Coins, Loader2 } from 'lucide-react'
import { Button, ButtonLink } from './ui'

const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * 클릭 한 번에 크레딧이 빠지는 동작(응시 시작, 롤백)을 실행하기 전에 띄우는 확인 창.
 * 무엇을 하는지, 쓸 크레딧, 지금 잔액과 쓰고 난 뒤 잔액을 보여 준다. 잔액이 모자라면 확인 대신 충전 링크를 보인다.
 * balance 가 null 이면(조회 중이거나 실패) 막지 않고 서버 판단에 맡긴다.
 * 첫 포커스는 취소, Esc 로 닫기, Tab 은 창 안에서만 돈다.
 */
export function CreditConfirmModal({
  title,
  description,
  cost,
  balance,
  busy = false,
  onConfirm,
  onCancel,
}: {
  title: string
  description: string
  cost: number
  balance: number | null
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const uid = useId()
  const panel = useRef<HTMLDivElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const short = balance != null && balance < cost

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    cancelRef.current?.focus()
    return () => opener?.focus?.()
  }, [])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onCancel()
      return
    }
    if (e.key !== 'Tab') return
    const items = Array.from(panel.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  return createPortal(
    <div
      className="fade-in fixed inset-0 z-[70] flex items-center justify-center bg-bg/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${uid}-title`}
      aria-describedby={`${uid}-body`}
      onKeyDown={onKeyDown}
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onCancel()}
    >
      <div ref={panel} className="w-full max-w-[420px] rounded-xl border border-line bg-panel p-6 shadow-modal">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-dim text-brand">
            <Coins size={20} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={`${uid}-title`} className="text-[18px] leading-7 font-bold text-text">
              {title}
            </h2>
            <p id={`${uid}-body`} className="mt-1 break-keep text-[15px] leading-6 text-text-muted">
              {description} <b className="tnum text-text">{cost.toLocaleString()} 크레딧</b>이 쓰입니다.
              {short && ` 잔액이 ${(cost - balance).toLocaleString()} 크레딧 모자랍니다.`}
            </p>
          </div>
        </div>
        <dl className="tnum mt-4 space-y-1.5 rounded-md bg-panel-raised px-4 py-3 text-[15px]">
          <div className="flex justify-between gap-3">
            <dt className="text-text-muted">쓸 크레딧</dt>
            <dd className="font-semibold text-text">{cost.toLocaleString()}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-text-muted">지금 잔액</dt>
            <dd className={short ? 'font-semibold text-alert' : 'font-semibold text-text'}>
              {balance == null ? '확인 중' : balance.toLocaleString()}
            </dd>
          </div>
          {balance != null && !short && (
            <div className="flex justify-between gap-3 border-t border-line pt-1.5">
              <dt className="text-text-muted">쓰고 난 뒤 잔액</dt>
              <dd className="font-semibold text-text">{(balance - cost).toLocaleString()}</dd>
            </div>
          )}
        </dl>
        <div className="mt-6 flex justify-end gap-2">
          <Button ref={cancelRef} variant="ghost" disabled={busy} onClick={onCancel}>
            취소
          </Button>
          {short ? (
            <ButtonLink to="/credits" variant="primary">
              충전하러 가기
            </ButtonLink>
          ) : (
            <Button variant="primary" disabled={busy} onClick={onConfirm}>
              {busy && <Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden />}
              확인, {cost.toLocaleString()} 크레딧 사용
            </Button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
