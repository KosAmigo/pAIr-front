// 결과 리포트 맨 위 3줄 요약(잘한 점 / 아쉬운 점 / 다음에 해 볼 것). 채점이 끝날 때 백엔드가 한 번 만들어 리포트 summary 로 내려 준다.
// summary 가 없는 예전 리포트나 요약 생성에 실패한 리포트는 카드를 그리지 않는다.
import { CircleAlert, Footprints, ThumbsUp, type LucideIcon } from 'lucide-react'
import type { ReportSummary } from '../../api'
import { cx } from '../cx'
import { Panel } from '../ui'

const ROWS: { key: keyof ReportSummary; label: string; Icon: LucideIcon; tone: string }[] = [
  { key: 'strength', label: '잘한 점', Icon: ThumbsUp, tone: 'bg-signal/10 text-signal' },
  { key: 'weakness', label: '아쉬운 점', Icon: CircleAlert, tone: 'bg-caution/12 text-caution' },
  { key: 'next', label: '다음에 해 볼 것', Icon: Footprints, tone: 'bg-info/12 text-info' },
]

export function ReportSummaryCard({ summary }: { summary: ReportSummary | null | undefined }) {
  if (!summary || !ROWS.every((r) => summary[r.key]?.trim())) return null
  return (
    <Panel reveal label="SUMMARY" title="3줄 요약" className="col-span-12">
      <ul className="grid gap-4 @4xl:grid-cols-3 @4xl:gap-6">
        {ROWS.map(({ key, label, Icon, tone }) => (
          <li key={key} className="flex min-w-0 items-start gap-3">
            <span className={cx('mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full', tone)}>
              <Icon size={16} aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-text-muted">{label}</p>
              <p className="mt-0.5 text-[16px] leading-6 font-semibold break-words text-text">{summary[key]}</p>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
