import { useState } from 'react'
import { Star } from 'lucide-react'
import type { TaskSummary } from '../api'
import { TaskStarModal } from './TaskStarModal'

/**
 * 과제 카드의 평균 별점(별 아래 점수, 세로). 별점이 3개 이상이면 "4.3", 1~2개면 "모으는 중", 하나도 없으면 아무것도 그리지 않는다.
 * 누르면 점수 구간별 평균 별점 창이 뜬다(카드 안의 다른 링크를 누른 것으로 처리되지 않게 이벤트를 막는다).
 */
export function TaskStarBadge({ t }: { t: { id: string; title: string } & Pick<TaskSummary, 'averageStars' | 'starCount'> }) {
  const [open, setOpen] = useState(false)
  if (!t.starCount) return null
  const avg = t.averageStars
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setOpen(true)
        }}
        aria-label={avg == null ? `${t.title} 별점 모으는 중, 자세히 보기` : `${t.title} 평균 별점 ${avg.toFixed(1)}점, 자세히 보기`}
        className="inline-flex flex-col items-center gap-0.5 rounded-md font-mono text-[12px] leading-none whitespace-nowrap text-text-muted hover:text-brand"
      >
        <Star size={14} className={avg == null ? 'text-text-faint' : 'fill-caution text-caution'} aria-hidden />
        {avg == null ? <span className="font-sans text-[10px]">모으는 중</span> : <b className="tnum">{avg.toFixed(1)}</b>}
      </button>
      {open && <TaskStarModal taskId={t.id} title={t.title} onClose={() => setOpen(false)} />}
    </>
  )
}
