import { cx } from '../../../components/cx'
import type { StepPlan } from '../../../data/taskGen'

/**
 * 카드용 진행 막대: 단계마다 칸 하나, 묶음(생성, 확인, 저장) 사이는 살짝 띄운다. 전체 폭은 고정이라 칸 수가 달라도 카드끼리 줄이 맞는다.
 * 끝난 단계는 꽉 찬 색, 지금 단계는 은은히 깜빡이고, 남은 단계는 옅은 회색. 지금 단계 이름은 마우스를 올리면(title) 보이고, 읽어 주는 값은 progressbar 속성이 맡는다
 */
export function GenPlanBar({ plan, dim, bar, label }: { plan: StepPlan; dim?: boolean; bar: string; label: string }) {
  return (
    <span
      data-testid="gen-plan-bar"
      role="progressbar"
      aria-label="생성 단계"
      aria-valuemin={1}
      aria-valuemax={plan.total}
      aria-valuenow={plan.at + 1}
      aria-valuetext={label}
      title={label}
      className={cx('flex h-4 w-full min-w-0 items-stretch', dim && 'opacity-60')}
    >
      {plan.steps.map((s, i) => (
        <span
          key={s.key}
          data-testid="gen-plan-cell"
          data-state={s.state}
          title={s.name}
          className={cx(
            'relative min-w-0 flex-1 rounded-[4px]',
            i > 0 && (plan.steps[i - 1].group !== s.group ? 'ml-2' : 'ml-0.5'),
            s.state === 'todo' ? 'bg-line-strong/50' : bar,
            s.state === 'active' && 'animate-[pulse_1.6s_ease-in-out_infinite] motion-reduce:animate-none',
          )}
        />
      ))}
    </span>
  )
}
