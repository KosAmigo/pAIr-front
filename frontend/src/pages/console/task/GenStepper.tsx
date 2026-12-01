// 상세 머리의 진행 표시: 제목 옆의 단계 아이콘 줄(GenStepIcons)과 칩 아래 한 줄 문장(GenStatusLine).
// 지금 단계는 빛나는 링이 돌고 퍼지며(움직임 줄이기에서는 정지), 끝난 단계는 체크, 남은 단계는 흐리게, 실패 단계는 빨간 X.
// 막대·작은 단계 줄은 이 표시 하나로 합쳤다. 높이는 상태가 바뀌어도 그대로다.
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { Check, X } from 'lucide-react'
import { cx } from '../../../components/cx'
import { springs } from '../../../lib/motion'
import { stepNarration, stepStates, type GenStep, type GenTrack, type TaskGenJob } from '../../../data/taskGen'
import { STEP_ICON } from './GenProgress'

type Props = {
  job: Pick<TaskGenJob, 'status' | 'step' | 'waitingBatch'>
  step: GenStep
  retried: boolean
  track: GenTrack
  /** 백엔드 세부 단계 글을 사람 말로 바꾼 것 */
  detail: string | null
  /** 주면 지금 하는 일 문장 대신 이 안내를 같은 높이 자리에 보인다(대기·실패·취소·삭제됨) */
  message?: ReactNode
  /** 만든 과제가 지워졌다 */
  gone?: boolean
}

/** off: 취소·삭제돼 멈춘 모양 */
type NodeState = 'done' | 'active' | 'todo' | 'fail' | 'off'

/** 제목 옆에 놓는 단계 아이콘 줄. 폭은 늘 같고(아이콘 + 아래 글자), 줄어들지 않는다 */
export function GenStepIcons({ job, step, retried, gone = false }: Pick<Props, 'job' | 'step' | 'retried' | 'gone'>) {
  const base = stepStates(step, retried)
  const steps: { step: GenStep; state: NodeState }[] = base.map((x) => {
    if (job.status === 'DONE') return { ...x, state: gone ? 'off' : 'done' }
    if (job.status === 'QUEUED') return { ...x, state: 'todo' }
    if (job.status === 'CANCELED') return { ...x, state: x.state === 'done' ? 'done' : 'off' }
    if (job.status === 'FAILED') return { ...x, state: x.state === 'active' ? 'fail' : x.state }
    return x
  })
  const running = job.status === 'RUNNING' && !job.waitingBatch
  return (
    <ol aria-label="생성 단계" className="flex shrink-0 items-start px-1">
      {steps.map(({ step: s, state }, i) => (
        <li key={s} className="flex items-start">
          <StepNode label={s} state={state} spin={running} />
          {i < steps.length - 1 && <Link state={state} running={running} />}
        </li>
      ))}
    </ol>
  )
}

/** 칩 줄 아래 한 줄: 세부 단계 글(굵게) + 지금 하는 일, 또는 대기·실패·취소·삭제됨 안내. 높이는 늘 한 줄 */
export function GenStatusLine({ job, step, track, detail, message }: Pick<Props, 'job' | 'step' | 'track' | 'detail' | 'message'>) {
  const done = job.status === 'DONE'
  const say = done ? '모든 단계가 끝났어요' : stepNarration(step, track)
  return (
    <div aria-live="polite" className="flex h-6 min-w-0 items-center overflow-hidden">
      {message ?? (
        <p className="truncate text-[14px] leading-6 break-keep text-text-muted">
          <span data-testid={detail && !done ? 'gen-detail' : undefined} className="font-bold text-text">
            {done ? say : (detail ?? say)}
          </span>
          {!done && detail ? <span className="ml-2 font-medium">{say}</span> : null}
        </p>
      )}
    </div>
  )
}

const NOTE: Record<NodeState, string> = { done: ' (끝남)', active: ' (진행 중)', todo: ' (대기)', fail: ' (실패)', off: ' (멈춤)' }

function StepNode({ label, state, spin }: { label: GenStep; state: NodeState; spin: boolean }) {
  const Icon = STEP_ICON[label]
  const active = state === 'active'
  return (
    <div className="flex w-14 shrink-0 flex-col items-center gap-1">
      <span
        aria-hidden
        className={cx(
          'relative inline-flex size-10 items-center justify-center rounded-full transition-[background-color,box-shadow] duration-300 motion-reduce:transition-none',
          active && 'bg-brand-dim text-brand shadow-[0_0_0_4px_rgb(108_71_255/0.1),0_0_22px_rgb(108_71_255/0.4)]',
          state === 'done' && 'bg-signal text-white',
          state === 'fail' && 'bg-alert text-white',
          state === 'todo' && 'bg-line-strong/30 text-text-faint',
          state === 'off' && 'bg-line-strong/30 text-text-faint opacity-60',
        )}
      >
        {active && spin && (
          <>
            <span className="absolute inset-0 animate-ping rounded-full bg-brand/20 motion-reduce:animate-none" />
            <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-brand border-r-brand-blue motion-reduce:animate-none" />
          </>
        )}
        {active && !spin && <span className="absolute inset-0 rounded-full border-2 border-brand/50" />}
        {state === 'done' ? (
          <motion.span key="done" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={springs.gentle} className="inline-flex">
            <Check size={20} strokeWidth={3} />
          </motion.span>
        ) : state === 'fail' ? (
          <X size={20} strokeWidth={3} />
        ) : (
          <Icon size={20} strokeWidth={1.9} className="relative" />
        )}
      </span>
      <span className={cx('text-[12px] leading-4 font-bold whitespace-nowrap', state === 'todo' || state === 'off' ? 'text-text-faint' : state === 'fail' ? 'text-alert' : 'text-text')}>
        {label}
        <span className="sr-only">{NOTE[state]}</span>
      </span>
    </div>
  )
}

/** 단계 사이 선: 끝난 단계 뒤는 가득, 지금 단계 뒤는 빛이 흐르는 반쯤, 나머지는 빈 선 */
function Link({ state, running }: { state: NodeState; running: boolean }) {
  const full = state === 'done'
  const half = state === 'active' || state === 'fail'
  return (
    <span aria-hidden className="mt-[18px] -mx-1 h-1 w-8 shrink-0 overflow-hidden rounded-full bg-line-strong/50">
      <span
        className={cx(
          'block h-full origin-left rounded-full transition-transform duration-500 ease-out motion-reduce:transition-none',
          full ? 'bg-signal' : state === 'fail' ? 'bg-alert' : 'bg-brand',
          half && running && 'gen-shimmer',
        )}
        style={{ transform: `scaleX(${full ? 1 : half ? 0.45 : 0})` }}
      />
    </span>
  )
}
