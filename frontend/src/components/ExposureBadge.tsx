import { Flame, TriangleAlert } from 'lucide-react'
import { cx } from './cx'
import { exposureBadgeOf } from '../data/taskExposure'

/**
 * 노출 배지: WARN 은 "노출 많음"(caution), HIGH 는 "교체 필요"(alert).
 * LOW 이거나 칸이 없으면 아무것도 그리지 않는다. 마우스를 올리면 "N개 회사가 사용".
 * 글자가 길어져도 줄이 밀리지 않게 한 줄로 두고 줄어들지 않는다.
 */
export function ExposureBadge({
  task,
  className,
}: {
  task: { exposure?: string | null; exposureCompanies?: number | null }
  className?: string
}) {
  const b = exposureBadgeOf(task)
  if (!b) return null
  const high = b.level === 'HIGH'
  const Icon = high ? TriangleAlert : Flame
  return (
    <span
      data-testid="exposure-badge"
      data-level={b.level}
      title={b.tip ?? undefined}
      className={cx(
        'inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2 text-[12px] font-bold whitespace-nowrap',
        high
          ? 'border-alert/30 bg-[linear-gradient(135deg,rgb(204_38_54/0.14),rgb(204_38_54/0.04))] text-alert'
          : 'border-caution/30 bg-[linear-gradient(135deg,rgb(163_95_0/0.14),rgb(163_95_0/0.04))] text-caution',
        className,
      )}
    >
      <Icon size={12} strokeWidth={2.4} aria-hidden className={high ? 'rec-pulse' : undefined} />
      {b.label}
      {b.tip && <span className="sr-only">, {b.tip}</span>}
    </span>
  )
}
