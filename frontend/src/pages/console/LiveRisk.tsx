// 실시간 현황 표의 '감독' 칸: 지금 일어나는 중 / 알림 구간 / 판단 대기 구간 수 · 이벤트 수와, 마지막 카메라 이벤트의 증거 사진 열기.
// 판단할 게 있으면 진하게, 없으면 이벤트 수만 흐리게 보인다. 칸(줄)을 누르면 감독 기록 서랍이 열린다.
// 실시간 영상·화면 공유는 비용 때문에 쓰지 않는다. 감독관은 응시자 PC가 사건 때만 올리는 사진(시작 순간 + 앞 8초·뒤 4초)을 본다.
import { BellRing, Images } from 'lucide-react'
import { Tooltip } from '../../components/Tooltip'

type Props = { count: number; recent: boolean; pending: number; alerting: boolean; name: string; onEvidence?: () => void }

export function RiskCell({ count, recent, pending, alerting, name, onEvidence }: Props) {
  if (!recent && !pending && !count) return <span className="text-[13px] text-text-faint">—</span>
  return (
    <span className="inline-flex items-center gap-2 text-[13px]">
      {recent && <span className="rounded-sm bg-alert px-1.5 py-0.5 text-[11px] font-bold text-white">지금</span>}
      {alerting && <BellRing size={14} className="text-alert" aria-label="알림 구간 있음" />}
      {pending > 0 && <span className="font-semibold text-caution">대기 {pending}구간</span>}
      {count > 0 && <span className={pending > 0 || recent ? 'text-text-muted' : 'text-text-faint'}>이벤트 {count}건</span>}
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
