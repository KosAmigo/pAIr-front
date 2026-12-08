import { Check } from 'lucide-react'
import { cx } from '../../../components/cx'
import type { StepPlan } from '../../../data/taskGen'

/** 상세용: 같은 단계 계획을 이름과 함께 보여 준다. 지금 칸 강조, 끝난 칸 체크 */
export function GenPlanSteps({ plan, stopped }: { plan: StepPlan; stopped?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <ol aria-label="생성 단계" className="flex min-w-0 flex-wrap items-center gap-x-1 gap-y-1.5">
        {plan.steps.map((s, i) => (
          <li
            key={s.key}
            data-testid="gen-plan-step"
            data-state={s.state}
            className={cx('flex items-center gap-1', i > 0 && plan.steps[i - 1].group !== s.group && 'ml-2')}
          >
            <span
              className={cx(
                'inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-[12px] leading-4 font-bold whitespace-nowrap',
                s.state === 'done' && 'bg-brand/10 text-brand',
                s.state === 'active' && 'bg-brand text-white ring-2 ring-brand/30',
                s.state === 'active' && !stopped && 'animate-[pulse_1.8s_ease-in-out_infinite] motion-reduce:animate-none',
                s.state === 'todo' && 'bg-line-strong/30 text-text-faint',
              )}
            >
              {s.state === 'done' && <Check size={12} strokeWidth={3} aria-hidden />}
              {s.name}
              <span className="sr-only">{s.state === 'done' ? ' (끝남)' : s.state === 'active' ? ' (진행 중)' : ' (대기)'}</span>
            </span>
          </li>
        ))}
      </ol>
      <p data-testid="gen-plan-summary" className="text-[13px] leading-5 font-semibold text-text-muted">
        <span className="text-text">{plan.label}</span>
        {plan.detail ? (
          <span data-testid="gen-detail" className="ml-2">
            {plan.detail}
          </span>
        ) : null}
      </p>
    </div>
  )
}
