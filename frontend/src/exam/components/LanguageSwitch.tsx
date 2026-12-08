import { useState } from 'react'
import { X } from 'lucide-react'
import type { TaskLanguage } from '../../api'
import { cx } from '../../components/cx'
import { Button, IconButton } from '../../components/ui'
import { LANGUAGE_LABEL } from '../format'

/** 풀이 중 언어 전환(개발 과제). 바꾸면 쓰던 코드가 초기화되므로 확인창을 거친다 */
export function LanguageSwitch({
  current,
  languages,
  disabled,
  onChange,
}: {
  current: TaskLanguage
  languages: TaskLanguage[]
  disabled: boolean
  onChange: (language: TaskLanguage) => Promise<void>
}) {
  const [pending, setPending] = useState<TaskLanguage | null>(null)
  const [busy, setBusy] = useState(false)
  const confirm = async () => {
    if (!pending) return
    setBusy(true)
    try {
      await onChange(pending)
    } finally {
      setBusy(false)
      setPending(null)
    }
  }
  return (
    <>
      <div role="group" aria-label="언어" className="flex items-center rounded-sm border border-line bg-panel-sunken p-0.5">
        {languages.map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={l === current}
            disabled={disabled || busy}
            title={disabled ? '실행 중에는 바꿀 수 없습니다' : undefined}
            onClick={() => l !== current && setPending(l)}
            className={cx(
              'h-6 min-w-[60px] rounded-sm px-2 font-mono text-[12px] font-semibold transition-colors duration-[150ms] active:scale-[0.97] disabled:opacity-50',
              l === current ? 'bg-brand/15 text-brand' : 'text-text-muted hover:text-text',
            )}
          >
            {LANGUAGE_LABEL[l]}
          </button>
        ))}
      </div>
      {pending && (
        <div
          className="fade-in fixed inset-0 z-50 flex items-center justify-center bg-bg/70"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lang-title"
        >
          <div className="w-[440px] rounded-lg border border-line bg-panel shadow-modal">
            <header className="flex h-10 items-center border-b border-line px-4">
              <span className="label">LANGUAGE</span>
              <IconButton label="닫기" className="ml-auto" onClick={() => setPending(null)}>
                <X size={18} aria-hidden />
              </IconButton>
            </header>
            <div className="p-6">
              <h2 id="lang-title" className="text-h2 font-semibold">
                {LANGUAGE_LABEL[pending]}로 바꿀까요?
              </h2>
              <p className="mt-2 text-[15px] leading-6 text-text-muted">작성한 코드가 초기화됩니다. AI와 나눈 대화는 그대로 남습니다.</p>
            </div>
            <footer className="flex justify-end gap-2 border-t border-line px-6 py-4">
              <Button variant="ghost" onClick={() => setPending(null)}>
                취소
              </Button>
              <Button variant="primary" disabled={busy} onClick={() => void confirm()}>
                바꾸기
              </Button>
            </footer>
          </div>
        </div>
      )}
    </>
  )
}
