// '진행 중' 머리줄 오른쪽 새로고침 버튼('완료됨'의 모두 확인 버튼과 같은 모양). 누르면 바로 다시 불러오고, 마우스를 올리면 마지막 갱신 시각이 보인다.
import { RefreshCw } from 'lucide-react'

const clock = (ms: number | null) =>
  ms === null ? '아직 못 불러왔어요' : `마지막 갱신 ${[new Date(ms).getHours(), new Date(ms).getMinutes(), new Date(ms).getSeconds()].map((n) => String(n).padStart(2, '0')).join(':')}`

export function GenRefreshButton({ fetchedAt, refreshing, onRefresh }: { fetchedAt: number | null; refreshing: boolean; onRefresh: () => void }) {
  return (
    <button
      type="button"
      onClick={onRefresh}
      aria-label="새로고침"
      data-testid="gen-refresh"
      title={clock(fetchedAt)}
      className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-[13px] font-bold text-text-muted transition-colors duration-150 outline-none hover:bg-brand/[0.06] hover:text-brand focus-visible:ring-4 focus-visible:ring-brand/30"
    >
      <RefreshCw size={15} aria-hidden className={refreshing ? 'motion-safe:animate-spin' : undefined} /> 새로고침
    </button>
  )
}
