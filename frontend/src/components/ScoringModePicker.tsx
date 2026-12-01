import { cx } from './cx'
import { SCORING_MODES, scoringModeOf, type ScoringMode } from '../pages/console/scoringMode'

/** 채점 방식 고르기: 배치(기본) / 즉시 두 버튼과 짧은 설명. disabled 면 읽기 전용 */
export function ScoringModePicker({ value, onChange, disabled = false }: { value: ScoringMode; onChange: (v: ScoringMode) => void; disabled?: boolean }) {
  const current = SCORING_MODES.find((m) => m.value === scoringModeOf(value))!
  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label="채점 방식" className="flex w-fit gap-0.5 rounded-full bg-panel-raised p-0.5">
        {SCORING_MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            role="radio"
            aria-checked={value === m.value}
            disabled={disabled}
            onClick={() => onChange(m.value)}
            className={cx(
              'inline-flex h-8 min-w-[88px] items-center justify-center rounded-full px-4 text-[14px] font-semibold transition-colors disabled:cursor-default',
              value === m.value ? 'bg-white text-text shadow-sm' : 'text-text-muted enabled:hover:text-text',
            )}
          >
            {m.label}
          </button>
        ))}
      </div>
      <p className="text-[13px] leading-5 text-text-muted">{current.hint}</p>
    </div>
  )
}
