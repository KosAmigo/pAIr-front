import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { cx } from '../../components/cx'

export type CaseChoice = 'all' | string

/**
 * 출력 비교형 실행 패널의 "실행할 사례". 실행 버튼 옆에 작은 버튼 하나만 두고, 누르면 아래로 펼쳐진다
 * (사례 고르기, 내 입력 쓰기, 예시를 내 입력으로 복사). 줄을 따로 차지하지 않는다.
 */
export function RunCasesBar({
  samples,
  choice,
  onChoice,
  myInput,
  onMyInput,
  onCopy,
  disabled,
}: {
  samples: string[] // 'sample_1' …
  choice: CaseChoice
  onChoice: (c: CaseChoice) => void
  myInput: string
  onMyInput: (v: string) => void
  onCopy: (sample: string) => void
  disabled: boolean
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const label = (n: string) => `예시 ${n.replace('sample_', '')}`
  const chips: [CaseChoice, string][] = [['all', '전체'], ...samples.map((n): [string, string] => [n, label(n)]), ['my_1', '내 입력']]
  const current = chips.find(([v]) => v === choice)?.[1] ?? '전체'

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      triggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  // 실행이 시작되면 접는다
  useEffect(() => {
    if (disabled) setOpen(false)
  }, [disabled])

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-controls={panelId}
        title="실행할 테스트 케이스 고르기"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-8 w-[132px] items-center gap-1 rounded-sm border border-line bg-panel px-2 text-[13px] text-text-muted transition-colors duration-[150ms] hover:bg-panel-raised disabled:opacity-50"
      >
        <span className="shrink-0 text-text-faint">케이스:</span>
        <span className="min-w-0 flex-1 truncate text-left text-text">{current}</span>
        <ChevronDown size={14} className={cx('shrink-0 transition-transform duration-[150ms]', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <div
          id={panelId}
          role="group"
          aria-label="실행할 테스트 케이스"
          className="fade-in absolute top-full right-0 z-30 mt-1 flex w-[300px] max-w-[80vw] flex-col gap-2 rounded-md border border-line-strong bg-panel p-2 shadow-modal"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {chips.map(([value, text]) => (
              <button
                key={value}
                type="button"
                aria-pressed={choice === value}
                onClick={() => {
                  onChoice(value)
                  if (value !== 'my_1') {
                    setOpen(false)
                    triggerRef.current?.focus()
                  }
                }}
                className={cx(
                  'rounded-full border px-2.5 py-0.5 text-[12px]',
                  choice === value ? 'border-info bg-info/10 text-info' : 'border-line text-text-muted hover:bg-panel-raised',
                )}
              >
                {text}
              </button>
            ))}
          </div>
          {choice === 'my_1' && (
            <div className="flex flex-col gap-1.5">
              <textarea
                aria-label="내 입력"
                value={myInput}
                onChange={(e) => onMyInput(e.target.value)}
                rows={4}
                placeholder="직접 확인할 입력을 넣고 실행하세요 (cases/my_1.in 에 저장됩니다)"
                className="max-h-[40vh] w-full resize-y rounded border border-line bg-panel-sunken p-2 font-mono text-[13px] text-text"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {samples.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onCopy(n)}
                    className="rounded border border-line px-2 py-0.5 text-[12px] text-text-muted hover:bg-panel-raised"
                  >
                    {label(n)}을 내 입력으로 복사
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
