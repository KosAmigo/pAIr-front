import { X } from 'lucide-react'
import { Button, IconButton } from '../../components/ui'

/** 제출 직전에 문항 답을 서버에 다 보내지 못했을 때: 다시 보내 보거나, 그대로 제출하거나 */
export function UnsavedAnswersModal({
  count,
  busy,
  onRetry,
  onSubmitAnyway,
  onClose,
}: {
  count: number
  busy: boolean
  onRetry: () => void
  onSubmitAnyway: () => void
  onClose: () => void
}) {
  return (
    <div
      className="fade-in fixed inset-0 z-50 flex items-center justify-center bg-bg/70"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="unsaved-title"
    >
      <div className="w-[440px] rounded-lg border border-line bg-panel shadow-modal">
        <header className="flex h-10 items-center border-b border-line px-4">
          <span className="label">SAVE</span>
          <IconButton label="닫기" className="ml-auto" onClick={onClose}>
            <X size={18} aria-hidden />
          </IconButton>
        </header>
        <div className="p-6">
          <h2 id="unsaved-title" className="text-h2 font-semibold">
            저장 안 된 답 {count}개
          </h2>
          <p className="mt-2 text-[15px] leading-6 text-text-muted">
            네트워크 문제로 일부 문항 답을 서버에 보내지 못했습니다. 그대로 제출하면 이 답은 채점에 반영되지 않을 수 있습니다.
          </p>
        </div>
        <footer className="flex justify-end gap-2 border-t border-line px-6 py-4">
          <Button variant="ghost" disabled={busy} onClick={onSubmitAnyway}>
            그래도 제출
          </Button>
          <Button variant="primary" disabled={busy} onClick={onRetry}>
            다시 시도
          </Button>
        </footer>
      </div>
    </div>
  )
}
