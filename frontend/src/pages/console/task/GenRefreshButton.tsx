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
