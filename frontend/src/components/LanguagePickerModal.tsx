import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import type { TaskVariant } from '../api'
import { LANGUAGE_LABEL } from '../lib/taskLanguages'
import { Button, IconButton } from './ui'

/** 언어를 골라 푸는 과제의 시작 창. 고른 언어는 응시 중에 바꿀 수 없다 */
export function LanguagePickerModal({
  title,
  variants,
  onPick,
  onClose,
}: {
  title: string
  variants: TaskVariant[]
  onPick: (taskId: string) => void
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
      aria-labelledby="language-title"
      aria-describedby="language-body"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-[420px] rounded-xl border border-line bg-panel p-6 shadow-modal">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 id="language-title" className="text-[18px] leading-7 font-bold text-text">
              풀 언어를 고르세요
            </h2>
            <p id="language-body" className="mt-1 break-keep text-[15px] leading-6 text-text-muted">
              {title}
              <span className="block">시작한 뒤에는 언어를 바꿀 수 없습니다.</span>
            </p>
          </div>
          <IconButton label="닫기 (Esc)" onClick={onClose} className="-mt-1 -mr-2">
            <X size={18} aria-hidden />
          </IconButton>
        </div>
        <div className="mt-6 flex flex-col gap-2">
          {variants.map((v, i) => (
            <Button key={v.id} autoFocus={i === 0} variant="secondary" onClick={() => onPick(v.id)}>
              {LANGUAGE_LABEL[v.language]}
            </Button>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  )
}
