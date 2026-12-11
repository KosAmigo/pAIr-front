// 실시간 현황 표의 '판단' 칸: 지금 일어나는 중 / 알림 묶음 / 판단 대기 묶음 수와, 마지막 카메라 이벤트의 증거 사진 열기.
// 실시간 영상·화면 공유는 비용 때문에 쓰지 않는다. 감독관은 응시자 PC가 사건 때만 올리는 사진(시작 순간 + 앞 8초·뒤 4초)을 본다.
import { BellRing, Images } from 'lucide-react'
import { Tooltip } from '../../components/Tooltip'

type Props = { recent: boolean; pending: number; alerting: boolean; name: string; onEvidence?: () => void }

export function RiskCell({ recent, pending, alerting, name, onEvidence }: Props) {
  if (!recent && !pending) return <span className="text-[13px] text-text-faint">—</span>
  return (
    <span className="inline-flex items-center gap-2 text-[13px]">
      {recent && <span className="rounded-sm bg-alert px-1.5 py-0.5 text-[11px] font-bold text-white">지금</span>}
      {alerting && <BellRing size={14} className="text-alert" aria-label="알림 묶음 있음" />}
      {pending > 0 && <span className="font-semibold text-caution">대기 {pending}묶음</span>}
      {onEvidence && (
        <Tooltip label="마지막 카메라 이벤트의 증거 사진">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onEvidence()
            }}
            aria-label={`${name} 증거 사진 보기`}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-line px-2 text-[12px] font-semibold text-brand hover:bg-panel-raised"
          >
            <Images size={13} aria-hidden /> 증거
          </button>
        </Tooltip>
      )}
    </span>
  )
}
