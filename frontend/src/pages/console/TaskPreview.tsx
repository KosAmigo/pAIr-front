// DESIGN.md §7-9-3 응시자로 보기. 실제 응시 화면(RealExam)을 그대로 쓰는 읽기 전용 미리보기.
// 응시를 만들지 않으므로 기록이 남지 않는다. 타이머·저장·실행·AI·제출·감독은 꺼지고, 해당 버튼은 같은 자리에서 비활성이다.
// 데이터: 과제 정의(/api/console/tasks/{id}), 응시자에게 보이는 파일·자료 PDF·문항(관리자 API, 없으면 안내).
// 언어판이 있는 개발 과제는 응시 화면처럼 언어를 고르면 그 언어판 파일이 보인다.
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Eye, Loader2, X } from 'lucide-react'
import { cx } from '../../components/cx'
import { ErrorState } from '../../components/ErrorState'
import { useTaskDetail, useTaskVariants } from '../../data/consoleTasks'
import { LANGUAGE_LABEL } from '../../lib/taskLanguages'
import type { TaskLanguage, TaskVariant } from '../../api'
import { usePreviewSource } from '../../exam/usePreviewSource'
import RealExam from '../RealExam'

export default function TaskPreview() {
  const { taskId } = useParams()
  const [picked, setPicked] = useState<string | null>(null)
  // 같은 묶음의 언어판(관리자 API). 검수 대기 과제도 묶음 전체를 준다
  const variants = useTaskVariants(taskId)
  const code = picked && variants?.some((v) => v.id === picked) ? picked : (taskId ?? '')
  const { detail, error, reload } = useTaskDetail(code)
  const load = usePreviewSource(code, detail)

  const dev = detail ? detail.summary.type !== 'biz' : false
  const banner = <PreviewBanner variants={dev ? variants : undefined} code={code} onPick={setPicked} />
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

const LANGS: TaskLanguage[] = ['java', 'python', 'cpp']

/** variants: 개발 과제의 언어판. 없으면(비개발·불러오는 중·실패) 언어 칸을 보이지 않는다 */
function PreviewBanner({ variants, code, onPick }: { variants: TaskVariant[] | undefined; code: string; onPick: (id: string) => void }) {
  const navigate = useNavigate()
  const close = () => {
    window.close()
    // 새 창이 아니면 닫히지 않는다 → 콘솔 과제 상세로
    navigate(`/console/tasks/${encodeURIComponent(variants?.[0]?.id ?? code)}`)
  }
  return (
    <div role="note" className="flex h-8 shrink-0 items-center gap-2.5 bg-info px-4 text-[13px] font-semibold text-on-accent">
      <Eye size={14} aria-hidden />
      미리보기
      <span className="inline-block h-3 w-px bg-on-accent/50" aria-hidden />
      응시 기록이 남지 않아요. 실행·AI·제출은 막혀 있어요.
      {variants && (
        // 개발 과제는 세 언어를 늘 보여 준다. 없는 언어판은 비활성 + "없음"
        <div role="group" aria-label="미리볼 언어" className="ml-4 flex items-center gap-1">
          {LANGS.map((lang) => {
            const v = variants.find((x) => x.language === lang)
            return (
              <button
                key={lang}
                type="button"
                disabled={!v}
                aria-pressed={v ? v.id === code : undefined}
                title={v ? undefined : `${LANGUAGE_LABEL[lang]} 언어판이 없어요`}
                onClick={() => v && onPick(v.id)}
                className={cx(
                  'inline-flex min-w-[3.75rem] items-center justify-center gap-1 rounded-sm px-2 py-0.5 text-center',
                  v && v.id === code ? 'bg-on-accent text-info' : v ? 'hover:bg-on-accent/15' : 'cursor-not-allowed opacity-60',
                )}
              >
                {LANGUAGE_LABEL[lang]}
                {!v && <span className="text-[11px] font-normal">없음</span>}
              </button>
            )
          })}
        </div>
      )}
      <button type="button" onClick={close} className="ml-auto inline-flex items-center gap-1 rounded-sm px-2 py-0.5 hover:bg-on-accent/15">
        <X size={14} aria-hidden /> 닫기
      </button>
    </div>
  )
}
