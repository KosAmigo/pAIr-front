import { CornerDownLeft } from 'lucide-react'
import { cx } from './cx'
import { isMacPlatform, sendKeyLabel } from '../lib/keys'

export function SendKey({ ready, disabled, onClick }: { ready: boolean; disabled?: boolean; onClick: () => void }) {
  const on = ready && !disabled
  return (
    <button
      type="button"
      aria-label="전송"
      title={`전송 (${sendKeyLabel(isMacPlatform()).long})`}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        'inline-flex h-8 min-w-11 items-center justify-center rounded-sm border border-b-[3px] px-2 transition-colors duration-[120ms] active:translate-y-px active:border-b',
        on ? 'border-brand bg-brand/10 text-brand hover:bg-brand/16' : 'border-line-strong bg-panel text-text-faint',
        'disabled:cursor-not-allowed disabled:opacity-40',
      )}
    >
      <CornerDownLeft size={18} strokeWidth={2} aria-hidden />
    </button>
  )
}
