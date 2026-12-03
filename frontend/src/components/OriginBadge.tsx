import { Award } from 'lucide-react'
import { cx } from './cx'
import { LIVE_ORIGIN_LABEL, LIVE_ORIGIN_TIP } from '../data/taskOrigin'

/**
 * "기출 과제" 배지: 브랜드 그라데이션 테두리에 흰 바탕, 한 줄 고정이라 목록 줄 높이를 키우지 않는다.
 * 테두리는 배경 두 겹(안쪽 흰색, 바깥 그라데이션)으로 그려 둥근 모서리에서도 깨끗하다.
 */
export function OriginBadge({ className }: { className?: string }) {
  return (
    <span
      data-testid="origin-badge"
      title={LIVE_ORIGIN_TIP}
      className={cx(
        'inline-flex h-5 shrink-0 items-center gap-1 rounded-full border border-transparent px-2 text-[11px] leading-none font-extrabold whitespace-nowrap text-brand [background:linear-gradient(var(--color-panel,#fff),var(--color-panel,#fff))_padding-box,linear-gradient(120deg,rgb(108_71_255),rgb(47_91_234),rgb(139_92_246))_border-box]',
        className,
      )}
    >
      <Award size={11} aria-hidden />
      {LIVE_ORIGIN_LABEL}
      <span className="sr-only">. {LIVE_ORIGIN_TIP}</span>
    </span>
  )
}
