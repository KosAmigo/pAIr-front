// 리포트의 과제 별점 카드 (GET·POST /api/attempts/{id}/stars). 채점까지 끝난 내 자가진단 응시에서만 보이고,
// 별을 누르면 바로 저장하며 다시 눌러 고칠 수 있다. 대상이 아닌 응시(실전·기업·복기 분기 등)는 그리지 않는다.
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Star } from 'lucide-react'
import { api } from '../../api'
import { attemptStarsQuery } from '../../data/stars'
import { errorMessage, queryKeys } from '../../data/queryKeys'
import { cx } from '../cx'
import { Panel } from '../ui'

export function TaskStarCard({ attemptId }: { attemptId: string }) {
  const qc = useQueryClient()
  const q = useQuery(attemptStarsQuery(attemptId))
  const [hover, setHover] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const rate = useMutation({
    mutationFn: (stars: number) => api.rateTask(attemptId, stars),
    onSuccess: (s) => {
      setError(null)
      qc.setQueryData(queryKeys.attemptStars(attemptId), s)
      // 과제 카드의 평균과 팝업도 새 값으로
      void qc.invalidateQueries({ queryKey: queryKeys.tasks })
      void qc.invalidateQueries({ queryKey: queryKeys.taskStarsAll })
    },
    onError: (e) => setError(errorMessage(e)),
  })
  const s = q.data
  // 불러오지 못했거나 별점 대상이 아니면 리포트를 방해하지 않게 아무것도 그리지 않는다
  if (q.error || !s || s.status !== 'RATABLE') return null
  const shown = hover ?? s.myStars ?? 0
  return (
    <Panel reveal label="STAR" title="이 과제는 어땠나요?" className="col-span-12">
      <div className="flex flex-col gap-2">
        <div role="radiogroup" aria-label="과제 별점" className="flex items-center gap-1" onMouseLeave={() => setHover(null)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={s.myStars === n}
              aria-label={`${n}점`}
              disabled={rate.isPending}
              onMouseEnter={() => setHover(n)}
              onFocus={() => setHover(n)}
              onBlur={() => setHover(null)}
              onClick={() => rate.mutate(n)}
              className="inline-flex size-11 items-center justify-center rounded-md transition-transform duration-150 hover:scale-110 disabled:opacity-60"
            >
              <Star
                size={28}
                className={cx('transition-colors', n <= shown ? 'fill-caution text-caution' : 'text-text-faint')}
                aria-hidden
              />
            </button>
          ))}
        </div>
        <p role="status" className="min-h-6 text-[14px] leading-6 text-text-muted">
          {error ? (
            <span className="text-alert">{error}</span>
          ) : s.myStars ? (
            `별점 ${s.myStars}점을 남겼습니다. 다른 별을 눌러 고칠 수 있어요.`
          ) : (
            '채점까지 마친 사람만 줄 수 있어요. 과제 목록의 평균 별점에 반영됩니다.'
          )}
        </p>
      </div>
    </Panel>
  )
}
