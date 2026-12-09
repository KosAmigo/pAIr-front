import { useState } from 'react'
import { Star } from 'lucide-react'
import type { TaskSummary } from '../api'
import { TaskStarModal } from './TaskStarModal'

/**
 * 과제 카드의 평균 별점, 고정 폭 칸(36px) 안에 "★ 4.3" 가로 한 줄. 별점이 3개 이상이면 채운 별과 평균, 1~2개면 흐린 별 아이콘만(모으는 중은 툴팁과 접근성 이름),
 * 하나도 없으면 아무것도 그리지 않는다(칸은 부모가 비워 둔다).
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
        title={avg == null ? '별점 모으는 중' : undefined}
        aria-label={avg == null ? `${t.title} 별점 모으는 중, 자세히 보기` : `${t.title} 평균 별점 ${avg.toFixed(1)}점, 자세히 보기`}
        className="inline-flex h-8 w-9 items-center justify-center gap-0.5 rounded-md font-mono text-[12px] leading-none whitespace-nowrap text-text-muted hover:text-brand"
      >
        <Star size={14} className={avg == null ? 'text-text-faint' : 'fill-caution text-caution'} aria-hidden />
        {avg != null && <b className="tnum">{avg.toFixed(1)}</b>}
      </button>
      {open && <TaskStarModal taskId={t.id} title={t.title} onClose={() => setOpen(false)} />}
    </>
  )
}
