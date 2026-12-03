import { cx } from '../../components/cx'

export type CaseChoice = 'all' | string

/** 출력 비교형 실행 패널: 실행할 사례 고르기, 내 입력 쓰기, 예시를 내 입력으로 복사 */
export function RunCasesBar({
  samples, choice, onChoice, myInput, onMyInput, onCopy, disabled,
}: {
  samples: string[] // 'sample_1' …
  choice: CaseChoice
  onChoice: (c: CaseChoice) => void
  myInput: string
  onMyInput: (v: string) => void
  onCopy: (sample: string) => void
  disabled: boolean
}) {
  const label = (n: string) => `예시 ${n.replace('sample_', '')}`
  const chips: [CaseChoice, string][] = [['all', '전체'], ...samples.map((n): [string, string] => [n, label(n)]), ['my_1', '내 입력']]
  return (
    <div className="flex shrink-0 flex-col gap-2 border-b border-line bg-panel px-3 py-2">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="실행할 사례">
        <span className="text-[12px] text-text-faint">실행할 사례</span>
        {chips.map(([value, text]) => (
          <button
            key={value}
            type="button"
            disabled={disabled}
            aria-pressed={choice === value}
            onClick={() => onChoice(value)}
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
            disabled={disabled}
            rows={4}
            placeholder="직접 확인할 입력을 넣고 실행하세요 (cases/my_1.in 에 저장됩니다)"
            className="w-full resize-y rounded border border-line bg-panel-sunken p-2 font-mono text-[13px] text-text"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            {samples.map((n) => (
              <button
                key={n}
                type="button"
                disabled={disabled}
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
  )
}
