import { cx } from '../../../components/cx'
import type { StepPlan } from '../../../data/taskGen'

/** 카드용: 단계마다 작은 칸, 묶음(생성, 확인, 저장) 사이는 살짝 띄운다. 전체 폭은 고정이라 칸 수가 달라도 카드끼리 줄이 맞는다 */
export function GenPlanBar({ plan, dim, bar }: { plan: StepPlan; dim?: boolean; bar: string }) {
  return (
    <span data-testid="gen-plan-bar" className={cx('flex h-1 min-w-0 flex-1 items-stretch', dim && 'opacity-60')}>
      {plan.steps.map((s, i) => (
        <span
          key={s.key}
          data-testid="gen-plan-cell"
          data-state={s.state}
          title={s.name}
          className={cx('relative min-w-0 flex-1 rounded-[2px]', i > 0 && (plan.steps[i - 1].group !== s.group ? 'ml-1.5' : 'ml-px'), s.state === 'todo' ? 'bg-line-strong/50' : bar, s.state === 'active' && 'animate-[pulse_1.6s_ease-in-out_infinite] motion-reduce:animate-none')}
        />
      ))}
    </span>
  )
}

export function GenPlanLabel({ plan }: { plan: StepPlan }) {
  return (
    <span data-testid="gen-plan-label" title={plan.label} className="w-[132px] shrink-0 truncate text-right text-[11px] leading-4 font-bold text-text-muted">
      {plan.label}
    </span>
  )
}
