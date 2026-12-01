// DESIGN.md §7-9-3 응시자로 보기. 실제 응시 화면(RealExam)을 그대로 쓰는 읽기 전용 미리보기.
// 응시를 만들지 않으므로 기록이 남지 않는다. 타이머·저장·실행·AI·제출·감독은 꺼지고, 해당 버튼은 같은 자리에서 비활성이다.
// 데이터: 과제 정의(/api/console/tasks/{id}), 응시자에게 보이는 파일·자료 PDF·문항(관리자 API, 없으면 안내).
// 언어판이 있는 개발 과제는 응시 화면처럼 언어를 고르면 그 언어판 파일이 보인다.
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Eye, Loader2, X } from 'lucide-react'
import { cx } from '../../components/cx'
import { ErrorState } from '../../components/ErrorState'
import { useTaskDetail } from '../../data/consoleTasks'
import { tasksQuery } from '../../data/userQueries'
import { LANGUAGE_LABEL } from '../../lib/taskLanguages'
import type { TaskVariant } from '../../api'
import { usePreviewSource } from '../../exam/usePreviewSource'
import RealExam from '../RealExam'

export default function TaskPreview() {
  const { taskId } = useParams()
  const [picked, setPicked] = useState<string | null>(null)
  // 응시 화면과 같은 목록에서 이 과제의 언어판을 찾는다. 공개 전 과제나 언어판이 없으면 비어 있다 → 기준 언어(Java)만
  const list = useQuery({ ...tasksQuery, retry: false })
  const variants = useMemo<TaskVariant[]>(() => {
    const row = list.data?.find((t) => t.id === taskId || t.variants?.some((v) => v.id === taskId))
    return row?.variants ?? []
  }, [list.data, taskId])
  const code = picked && variants.some((v) => v.id === picked) ? picked : (taskId ?? '')
  const { detail, error, reload } = useTaskDetail(code)
  const load = usePreviewSource(code, detail)

  const banner = <PreviewBanner variants={variants} code={code} onPick={setPicked} />
  if (error || load.state === 'error') {
    return (
      <div className="flex h-full flex-col bg-bg">
        {banner}
        <div className="p-8">
          <ErrorState message={error ?? (load.state === 'error' ? load.message : '')} onRetry={reload} />
        </div>
      </div>
    )
  }
  if (load.state !== 'ready') {
    return (
      <div className="flex h-full flex-col bg-bg">
        {banner}
        <p className="flex items-center justify-center gap-2 py-32 text-[14px] text-text-muted">
          <Loader2 size={18} className="animate-spin text-brand" aria-hidden /> 과제를 불러오는 중
        </p>
      </div>
    )
  }
  return <RealExam key={code} preview={{ source: load.source, banner }} />
}

function PreviewBanner({ variants, code, onPick }: { variants: TaskVariant[]; code: string; onPick: (id: string) => void }) {
  const navigate = useNavigate()
  const close = () => {
    window.close()
    // 새 창이 아니면 닫히지 않는다 → 콘솔 과제 상세로
    navigate(`/console/tasks/${encodeURIComponent(variants.length ? (variants[0]?.id ?? code) : code)}`)
  }
  return (
    <div role="note" className="flex h-8 shrink-0 items-center gap-2.5 bg-info px-4 text-[13px] font-semibold text-on-accent">
      <Eye size={14} aria-hidden />
      미리보기
      <span className="inline-block h-3 w-px bg-on-accent/50" aria-hidden />
      응시 기록이 남지 않아요. 실행·AI·제출은 막혀 있어요.
      {variants.length > 1 && (
        <div role="group" aria-label="미리볼 언어" className="ml-4 flex items-center gap-1">
          {variants.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={v.id === code}
              onClick={() => onPick(v.id)}
              className={cx('min-w-[3.75rem] rounded-sm px-2 py-0.5 text-center', v.id === code ? 'bg-on-accent text-info' : 'hover:bg-on-accent/15')}
            >
              {LANGUAGE_LABEL[v.language]}
            </button>
          ))}
        </div>
      )}
      <button type="button" onClick={close} className="ml-auto inline-flex items-center gap-1 rounded-sm px-2 py-0.5 hover:bg-on-accent/15">
        <X size={14} aria-hidden /> 닫기
      </button>
    </div>
  )
}
