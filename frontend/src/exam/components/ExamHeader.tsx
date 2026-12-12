import { Check, CircleHelp } from 'lucide-react'
import type { Task } from '../../api'
import { cx } from '../../components/cx'
import { Button, IconButton, Logo, ModeBadge } from '../../components/ui'
import { CreditPill } from '../../components/CreditPill'
import { ViolationCounter, type useAntiCheating } from '../../anti-cheating'
import type { readLiveExam } from '../../proctor/liveExam.ts'
import { fmt } from '../format'
import type { LiveTab } from '../liveTasks'

export function ExamHeader({
  task,
  live,
  left,
  locked,
  tone,
  antiCheating,
  setActionError,
  setTourOpen,
  setConfirm,
  tabs,
  onTab,
  preview = false,
  liveLook = false,
  submitBlock = null,
}: {
  task: Task
  live: ReturnType<typeof readLiveExam>
  left: number
  locked: boolean
  tone: string
  antiCheating: ReturnType<typeof useAntiCheating>
  setActionError: (e: string | null) => void
  setTourOpen: (open: boolean) => void
  setConfirm: (open: boolean) => void
  /** 실전 과제가 2개 이상일 때만. 있으면 과제 제목 대신 탭을 보여 준다 */
  tabs?: LiveTab[]
  onTab?: (t: LiveTab) => void
  preview?: boolean
  /** 미리보기에서 실전 응시 모습으로 보이게 한다. 실제 감독은 켜지 않는다 */
  liveLook?: boolean
  /** 실행이나 AI 답변 중처럼 제출을 막아야 할 때의 이유(툴팁). 없으면 제출 가능 */
  submitBlock?: string | null
}) {
  const liveShown = !!live || liveLook
  return (
    <header className="relative flex h-11 shrink-0 items-center justify-between border-b border-line bg-panel px-4">
      <div className="flex min-w-0 items-center gap-3">
        <Logo linked={!liveShown} />
        {/* 시험 종류 배지는 로고 옆에 고정한다. 과제 탭 개수·제목 길이에 따라 위치가 흔들리지 않게 */}
        <ModeBadge mode={liveShown ? 'live' : 'self'} />
        <span className="h-4 w-px bg-line" aria-hidden />
        {tabs && tabs.length > 1 ? (
          <nav aria-label="과제" className="flex items-center gap-1" data-tour="task-tabs">
            {tabs.map((t, i) => (
              <button
                key={t.taskId}
                type="button"
                aria-current={t.current ? 'page' : undefined}
                aria-disabled={t.submitted && !t.current ? true : undefined}
                disabled={t.submitted && !t.current}
                onClick={() => onTab?.(t)}
                className={cx(
                  'inline-flex h-7 min-w-[72px] items-center justify-center gap-1 rounded-sm px-2.5 text-[14px] font-semibold transition-colors duration-[150ms] active:scale-[0.97]',
                  t.current
                    ? 'bg-brand/15 text-brand'
                    : t.submitted
                      ? 'text-text-faint'
                      : 'text-text-muted hover:bg-panel-raised hover:text-text',
                )}
              >
                과제 {i + 1}
                {t.submitted && <Check size={14} aria-label="제출함" />}
              </button>
            ))}
          </nav>
        ) : (
          <span className="truncate text-[15px] font-semibold">{task.title}</span>
        )}
      </div>
      <div
        className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-baseline gap-2 px-2"
        data-tour="timer"
        aria-label={`남은 시간 ${fmt(left)}`}
      >
        <span className="label">{locked ? 'FOLLOW-UP' : 'REMAINING'}</span>
        <span className={cx('tnum font-mono text-[21px] leading-7 font-semibold transition-colors duration-[180ms]', tone)} role="timer">
          {left < 0 && !locked ? '-' : ''}
          {fmt(Math.abs(left))}
        </span>
      </div>
      <div className="flex shrink-0 items-center justify-end gap-3">
        <IconButton label="사용 안내" onClick={() => setTourOpen(true)}>
          <CircleHelp size={18} aria-hidden />
        </IconButton>
        {!live && !preview && <CreditPill />}
        {liveShown && (
          <>
            <Button
              variant="ghost"
              size="sm"
              disabled={preview}
              title={preview ? '미리보기' : undefined}
              onClick={() => void antiCheating.requestFullscreen().catch(() => setActionError('전체 화면으로 전환할 수 없습니다.'))}
            >
              전체 화면 시작
            </Button>
            <ViolationCounter count={antiCheating.count} />
          </>
        )}
        {!locked && (
          <Button
            variant="primary"
            size="sm"
            className="w-[104px]"
            data-tour="submit"
            disabled={preview || !!submitBlock}
            title={preview ? '미리보기' : (submitBlock ?? undefined)}
            onClick={() => setConfirm(true)}
          >
            {tabs && tabs.length > 1 ? '이 과제 제출' : '제출'}
          </Button>
        )}
      </div>
    </header>
  )
}
