import { CornerDownLeft } from 'lucide-react'
import { cx } from './cx'
import { CreditCost } from './CreditCost'
import { isMacPlatform, sendKeyLabel } from '../lib/keys'

export function SendKey({
  ready,
  disabled,
  onClick,
  cost,
  costHint,
  short = false,
}: {
  ready: boolean
  disabled?: boolean
  onClick: () => void
  /** 보내면 쓰이는 크레딧. 없으면(관리자, 실전) 표시하지 않는다 */
  cost?: number
  costHint?: string
  short?: boolean
}) {
  const on = ready && !disabled
  const label = cost != null ? `보내기, ${costHint ?? `${cost} 크레딧 사용`}` : '전송'
  return (
    <button
      type="button"
      aria-label={label}
      title={`${label} (${sendKeyLabel(isMacPlatform()).long})`}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        'inline-flex h-8 min-w-11 items-center justify-center gap-2 rounded-sm border border-b-[3px] px-2 transition-colors duration-[120ms] active:translate-y-px active:border-b',
        on ? 'border-brand bg-brand/10 text-brand hover:bg-brand/16' : 'border-line-strong bg-panel text-text-faint',
        'disabled:cursor-not-allowed disabled:opacity-40',
      )}
    >
      {cost != null && <CreditCost cost={cost} short={short} className="text-[14px]" />}
      <CornerDownLeft size={18} strokeWidth={2} aria-hidden />
    </button>
  )
}
