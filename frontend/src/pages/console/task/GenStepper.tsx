// 상세 머리의 진행 줄: 가는 막대(단계 기준 채움) + 단계 점 + 지금 하는 일.
// 목록 카드의 진행 막대와 같은 채움 규칙(stepFraction, 줄어들지 않음)을 쓴다. 높이는 상태가 바뀌어도 그대로다.
import { useState, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { cx } from '../../../components/cx'
import { jobFill, stepNarration, stepStates, type GenStep, type GenTrack, type TaskGenJob } from '../../../data/taskGen'

type Props = {
  job: Pick<TaskGenJob, 'status' | 'step' | 'waitingBatch'>
  step: GenStep
  retried: boolean
  track: GenTrack
  /** 백엔드 세부 단계 글을 사람 말로 바꾼 것 */
  detail: string | null
  /** 주면 단계 점·문장 대신 이 안내를 같은 높이 자리에 보인다(대기·실패·취소·삭제됨) */
  message?: ReactNode
  /** 만든 과제가 지워졌다 */
  gone?: boolean
}

export function GenStepper({ job, step, retried, track, detail, message, gone = false }: Props) {
  const [fill, setFill] = useState(0)
  const nextFill = job.status === 'RUNNING' ? jobFill(job.step, fill) : fill
  if (nextFill !== fill) setFill(nextFill)
  const done = job.status === 'DONE'
  const pct = done ? 1 : job.status === 'QUEUED' ? 0 : nextFill
  const running = job.status === 'RUNNING' && !job.waitingBatch
  const steps = stepStates(step, retried).map((x) => (done ? { ...x, state: 'done' as const } : x))
  const bar = gone ? 'bg-text-faint' : done ? 'bg-signal' : job.status === 'FAILED' ? 'bg-alert' : job.status === 'CANCELED' ? 'bg-text-faint' : track === 'BIZ' ? 'bg-comp-6' : 'bg-branch-2'
  const say = done ? '모든 단계가 끝났어요' : stepNarration(step, track)

  return (
    <div className="flex flex-col gap-2.5">
      <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-line-strong/50">
        <span
          data-testid="detail-bar"
          className={cx(
            'block h-full origin-left rounded-full transition-transform duration-500 ease-out motion-reduce:transition-none',
            bar,
            running && 'gen-shimmer',
            job.status === 'RUNNING' && job.waitingBatch && 'opacity-60',
          )}
          style={{ transform: `scaleX(${pct})` }}
        />
      </span>
      {message ? (
        <div className="flex min-h-[74px] items-center">{message}</div>
      ) : (
        <>
          <ol className="flex flex-wrap items-center gap-x-5 gap-y-1">
            {steps.map(({ step: s, state }) => (
              <li key={s} className={cx('inline-flex items-center gap-1.5 text-[13px] leading-5', state === 'todo' ? 'font-semibold text-text-faint' : 'font-bold text-text')}>
                <span
                  aria-hidden
                  className={cx(
                    'inline-flex size-4 items-center justify-center rounded-full',
                    state === 'done' && 'bg-signal text-white',
                    state === 'active' && 'border-2 border-brand',
                    state === 'todo' && 'border-2 border-line-strong',
                  )}
                >
                  {state === 'done' && <Check size={10} strokeWidth={3.5} />}
                  {state === 'active' && <span className="size-1.5 animate-pulse rounded-full bg-brand motion-reduce:animate-none" />}
                </span>
                {s}
                <span className="sr-only">{state === 'done' ? ' (끝남)' : state === 'active' ? ' (진행 중)' : ' (대기)'}</span>
              </li>
            ))}
          </ol>
          {/* 두 줄 자리를 늘 잡아 둔다: 세부 글(굵게) + 지금 하는 일(옅게) */}
          <div aria-live="polite" className="flex min-h-[44px] flex-col gap-0.5">
            <p data-testid={detail && !done ? 'gen-detail' : undefined} className="text-[14px] leading-5 font-bold break-keep text-text">
              {done ? say : (detail ?? say)}
            </p>
            <p className="min-h-5 text-[13px] leading-5 font-medium break-keep text-text-muted">{!done && detail ? say : null}</p>
          </div>
        </>
      )}
    </div>
  )
}
