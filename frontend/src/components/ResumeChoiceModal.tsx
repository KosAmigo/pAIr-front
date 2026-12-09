import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { Button, IconButton } from './ui'

/** 풀던 응시가 있는 과제에 도전했을 때 뜨는 작은 창: 이어서 풀기(기본) 또는 처음부터 새로 */
export function ResumeChoiceModal({
  title,
  onResume,
  onRestart,
  onClose,
}: {
  title: string
  onResume: () => void
  onRestart: () => void
  onClose: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return createPortal(
    <div
      className="fade-in fixed inset-0 z-[70] flex items-center justify-center bg-bg/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="resume-title"
      aria-describedby="resume-body"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-[420px] rounded-xl border border-line bg-panel p-6 shadow-modal">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 id="resume-title" className="text-[18px] leading-7 font-bold text-text">
              풀던 응시가 있어요
            </h2>
            <p id="resume-body" className="mt-1 break-keep text-[15px] leading-6 text-text-muted">
              {title}
              <span className="block">이어서 풀거나, 처음부터 새로 시작할 수 있어요.</span>
            </p>
          </div>
          <IconButton label="닫기 (Esc)" onClick={onClose} className="-mt-1 -mr-2">
            <X size={18} aria-hidden />
          </IconButton>
        </div>
        <div className="mt-6 flex flex-col gap-2">
          <Button autoFocus variant="primary" onClick={onResume}>
            이어서 풀기
          </Button>
          <Button variant="secondary" onClick={onRestart}>
            처음부터 새로
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
