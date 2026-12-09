import type { ReactNode } from 'react'
import { cx } from './cx'

/**
 * 탭 이름 옆 개수. 폭을 세 자리 기준으로 고정하고 왼쪽 정렬이라, 숫자는 이름에 붙어 있고 1자리, 2자리, 3자리로 바뀌어도 탭 폭이 움직이지 않는다.
 * alert 는 검수 전처럼 눈에 띄게 알릴 때(0이면 일반 숫자로 돌아간다).
 */
export function PillCount({ value, alert = false, className }: { value: number; alert?: boolean; className?: string }) {
  return (
    <span className={cx('inline-flex h-6 w-7 shrink-0 items-center justify-start', className)}>
      {alert && value > 0 ? (
        <span className="tnum inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-caution px-1.5 font-mono text-[13px] font-bold text-on-accent">
          {value}
        </span>
      ) : (
        <span className="tnum font-mono text-[13px] opacity-80">{value}</span>
      )}
    </span>
  )
}

/**
 * 콘솔 과제 탭(PillTabs)과 같은 모양의 여러 개 선택 묶음. 켜진 항목은 같은 그라데이션 알약으로 보인다.
 * 폭은 항목마다 고정이라 켜고 꺼도 아무것도 움직이지 않는다.
 */
export function PillToggleGroup<T extends string | number>({
  label,
  items,
  isOn,
  onToggle,
  icon,
  itemClassName = 'w-[76px]',
}: {
  label: string
  items: { value: T; label: ReactNode }[]
  isOn: (v: T) => boolean
  onToggle: (v: T) => void
  icon?: ReactNode
  itemClassName?: string
}) {
  return (
    <div role="group" aria-label={label} className="glass isolate flex w-fit items-center gap-1 rounded-full p-1.5">
      {icon && <span className="pl-3 text-text-muted">{icon}</span>}
      {items.map((it) => {
        const on = isOn(it.value)
        return (
          <button
            key={it.value}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(it.value)}
            className={cx(
              'relative inline-flex h-10 shrink-0 items-center justify-center rounded-full px-3 text-[15px] font-semibold whitespace-nowrap transition-colors',
              itemClassName,
              on ? 'text-on-accent' : 'text-text-muted hover:text-text',
            )}
          >
            {on && (
              <span
                className="bg-brand-gradient absolute inset-0 z-0 rounded-full shadow-[0_8px_24px_-8px_rgb(108_71_255/0.6)]"
                aria-hidden
              />
            )}
            <span className="relative z-10">{it.label}</span>
          </button>
        )
      })}
    </div>
  )
}
