import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Eye, Loader2, X } from 'lucide-react'
import { cx } from '../../components/cx'
import { ErrorState } from '../../components/ErrorState'
import { useTaskDetail, useTaskVariants } from '../../data/consoleTasks'
import { taskFormatText } from '../../data/ticketModel'
import { LANGUAGE_LABEL } from '../../lib/taskLanguages'
import type { TaskLanguage, TaskVariant } from '../../api'
import { usePreviewSource } from '../../exam/usePreviewSource'
import RealExam from '../RealExam'

export default function TaskPreview() {
  const { taskId } = useParams()
  const [picked, setPicked] = useState<string | null>(null)
  const variants = useTaskVariants(taskId)
  const code = picked && variants?.some((v) => v.id === picked) ? picked : (taskId ?? '')
  const { detail, error, reload } = useTaskDetail(code)
  const load = usePreviewSource(code, detail)

  const dev = detail ? detail.summary.type !== 'biz' : false
  // 기본 모습은 과제 용도(SELF는 자가진단, LIVE는 실전). 고른 값은 URL 에 두어 새로고침과 언어판 전환에도 유지한다
  const [params, setParams] = useSearchParams()
  const q = params.get('mode')
  const mode: PreviewMode = q === 'self' || q === 'live' ? q : detail?.summary.usage === 'LIVE' ? 'live' : 'self'
  const setMode = (m: PreviewMode) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        next.set('mode', m)
        return next
      },
      { replace: true },
    )
  const banner = (
    <PreviewBanner
      variants={dev ? variants : undefined}
      code={code}
      onPick={setPicked}
      mode={mode}
      onMode={setMode}
      format={taskFormatText(detail?.definition)}
    />
  )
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
  return <RealExam key={code} preview={{ source: load.source, banner, mode }} />
}

type PreviewMode = 'self' | 'live'
const LANGS: TaskLanguage[] = ['java', 'python', 'cpp']
const MODES: { value: PreviewMode; label: string }[] = [
  { value: 'self', label: '자가진단' },
  { value: 'live', label: '실전 응시' },
]

function PreviewBanner({
  variants,
  code,
  onPick,
  mode,
  onMode,
  format,
}: {
  format: string | null
  variants: TaskVariant[] | undefined
  code: string
  onPick: (id: string) => void
  mode: PreviewMode
  onMode: (m: PreviewMode) => void
}) {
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
      {format && (
        <span data-testid="preview-format" title={format} className="max-w-[22rem] truncate rounded-sm bg-on-accent/20 px-2 py-0.5">
          {format}
        </span>
      )}
      <div role="group" aria-label="미리볼 응시 모습" className="ml-4 flex items-center gap-1">
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            aria-pressed={m.value === mode}
            onClick={() => onMode(m.value)}
            className={cx(
              'inline-flex min-w-[5rem] items-center justify-center rounded-sm px-2 py-0.5 text-center',
              m.value === mode ? 'bg-on-accent text-info' : 'hover:bg-on-accent/15',
            )}
          >
            {m.label}
          </button>
        ))}
      </div>
      {variants && (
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
