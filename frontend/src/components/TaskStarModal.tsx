import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useQuery } from '@tanstack/react-query'
import { Loader2, Star, X } from 'lucide-react'
import type { TaskStarBucket } from '../api'
import { errorMessage } from '../data/queryKeys'
import { taskStarsQuery } from '../data/stars'
import { cx } from './cx'
import { ErrorState } from './ErrorState'
import { Button, IconButton } from './ui'

/** 점수 구간 한 줄: 구간 이름, 평균 별점 막대, 평균과 인원. 사람이 없는 구간은 "-" */
function BucketRow({ b }: { b: TaskStarBucket }) {
  const label = `${b.from}~${b.to}점`
  const empty = b.average == null
  return (
    <li
      className="grid grid-cols-[84px_minmax(0,1fr)_96px] items-center gap-3 text-[14px]"
      aria-label={empty ? `${label}: 별점 없음` : `${label}: 평균 별점 ${b.average}점, ${b.count}명`}
    >
      <span className="font-mono text-text-muted">{label}</span>
      <span aria-hidden className="h-2.5 overflow-hidden rounded-full bg-panel-raised">
        {!empty && <span className="block h-full rounded-full bg-caution" style={{ width: `${(b.average! / 5) * 100}%` }} />}
      </span>
      <span aria-hidden className={cx('tnum text-right font-mono', empty ? 'text-text-faint' : 'text-text')}>
        {empty ? (
          '-'
        ) : (
          <>
            <b>{b.average!.toFixed(1)}</b> <span className="text-text-muted">· {b.count}명</span>
          </>
        )}
      </span>
    </li>
  )
}

/**
 * 과제 카드의 별을 누르면 뜨는 창: 전체 평균 별점과, 받은 점수 구간 5개별 평균 별점.
 * 점수가 낮은 사람은 별점도 낮게 주기 쉬워서, 구간별로 나눠 보면 낮은 평균이 과제 탓인지 점수 탓인지 읽을 수 있다.
 */
export function TaskStarModal({ taskId, title, onClose }: { taskId: string; title: string; onClose: () => void }) {
  const q = useQuery(taskStarsQuery(taskId))
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const d = q.data
  return createPortal(
    <div
      className="fade-in fixed inset-0 z-[70] flex items-center justify-center bg-bg/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-star-title"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-[460px] rounded-xl border border-line bg-panel p-6 shadow-modal">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="label">과제 별점</p>
            <h2 id="task-star-title" className="mt-0.5 break-keep text-[18px] leading-7 font-bold text-text">
              {title}
            </h2>
          </div>
          <IconButton label="닫기 (Esc)" onClick={onClose} className="-mt-1 -mr-2">
            <X size={18} aria-hidden />
          </IconButton>
        </div>
        {q.isPending ? (
          <p role="status" className="mt-6 flex items-center gap-2 text-[15px] text-text-muted">
            <Loader2 size={16} className="animate-spin" aria-hidden /> 불러오는 중입니다.
          </p>
        ) : q.error || !d ? (
          <div className="mt-4">
            <ErrorState message={errorMessage(q.error) ?? '별점을 불러오지 못했습니다.'} onRetry={() => void q.refetch()} />
          </div>
        ) : (
          <>
            <div className="mt-5 flex items-end gap-3">
              <Star size={28} className="mb-1 fill-caution text-caution" aria-hidden />
              <span className="tnum font-mono text-[40px] leading-10 font-extrabold text-text">
                {d.average == null ? '-' : d.average.toFixed(1)}
              </span>
              <span className="mb-1 text-[14px] text-text-muted">/ 5 · 별점 {d.count.toLocaleString('ko-KR')}개</span>
            </div>
            <p className="mt-4 text-[13px] leading-5 text-text-muted">
              받은 점수 구간별 평균 별점입니다. 점수가 낮은 사람은 별점도 낮게 주는 경향이 있어 구간으로 나눠 보여 줍니다.
            </p>
            <ul className="mt-3 flex flex-col gap-3" aria-label="점수 구간별 평균 별점">
              {[...d.buckets].reverse().map((b) => (
                <BucketRow key={b.from} b={b} />
              ))}
            </ul>
          </>
        )}
        <div className="mt-6 flex justify-end">
          <Button autoFocus variant="primary" onClick={onClose}>
            확인
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
