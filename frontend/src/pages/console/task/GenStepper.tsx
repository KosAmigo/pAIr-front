import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { X } from 'lucide-react'
import { cx } from '../../../components/cx'
import { stepNarration, stepStates, type GenStep, type GenTrack, type TaskGenJob } from '../../../data/taskGen'
import { STEP_ICON } from './genShared'

type Props = {
  job: Pick<TaskGenJob, 'status' | 'step' | 'waitingBatch'>
  step: GenStep
  retried: boolean
  track: GenTrack
  detail: string | null
  message?: ReactNode
  gone?: boolean
}

type NodeState = 'done' | 'active' | 'todo' | 'fail' | 'off'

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
const SHORT: Record<GenStep, string> = { '생성 중': '생성', '확인 중': '확인', '다시 생성 중': '재생성', '저장 중': '저장' }

const GLASS =
  'bg-gradient-to-br from-brand/25 to-brand-blue/25 backdrop-blur-md ring-1 ring-white/60 shadow-[inset_0_1px_0_rgb(255_255_255/0.7),0_6px_18px_rgb(108_71_255/0.25)]'

function StepNode({ label, state, spin }: { label: GenStep; state: NodeState; spin: boolean }) {
  const Icon = STEP_ICON[label]
  const active = state === 'active'
  return (
    <div className="flex w-14 shrink-0 flex-col items-center gap-1">
      <span
        aria-hidden
        className={cx(
          'relative inline-flex size-10 items-center justify-center rounded-full transition-[background-color,box-shadow] duration-300 motion-reduce:transition-none',
          (state === 'done' || active) && GLASS,
          active && 'text-brand shadow-[inset_0_1px_0_rgb(255_255_255/0.6),0_0_24px_rgb(108_71_255/0.35)]',
          state === 'done' && 'text-brand',
          state === 'fail' &&
            'bg-alert/15 text-alert ring-1 ring-alert/30 shadow-[inset_0_1px_0_rgb(255_255_255/0.6),0_4px_14px_rgb(220_38_38/0.15)]',
          (state === 'todo' || state === 'off') &&
            'border border-dashed border-line-strong bg-white/30 text-text-faint/70 backdrop-blur-sm',
          state === 'off' && 'opacity-60',
        )}
      >
        {active && spin && (
          <>
            <span className="absolute -inset-1.5 -z-10 animate-[pulse_2.4s_ease-in-out_infinite] rounded-full bg-gradient-to-br from-brand/30 to-brand-blue/30 blur-md motion-reduce:animate-none" />
            <span className="absolute inset-0 animate-[spin_3.2s_linear_infinite] rounded-full bg-[conic-gradient(from_0deg,transparent_0%,rgb(108_71_255)_45%,rgb(47_91_234)_75%,transparent_100%)] [mask:radial-gradient(farthest-side,transparent_calc(100%-2.5px),#000_calc(100%-2px))] motion-reduce:animate-none" />
          </>
        )}
        {active && !spin && <span className="absolute inset-0 rounded-full border-2 border-brand/40" />}
        {state === 'done' ? (
          <>
            <motion.span
              className="absolute inset-0 rounded-full bg-gradient-to-br from-brand/40 to-brand-blue/40"
              initial={{ scale: 1, opacity: 0.7 }}
              animate={{ scale: 1.9, opacity: 0 }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
            />
            <svg
              viewBox="0 0 24 24"
              width="22"
              height="22"
              fill="none"
              stroke="currentColor"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="relative"
            >
              <motion.path
                d="M5 12.5l4.5 4.5L19 7.5"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.45, ease: 'easeOut', delay: 0.1 }}
              />
            </svg>
          </>
        ) : state === 'fail' ? (
          <X size={20} strokeWidth={3} />
        ) : active && spin ? (
          <motion.span
            className="relative inline-flex"
            animate={{ y: [0, -1.5, 0] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          >
            <Icon size={20} strokeWidth={1.9} />
          </motion.span>
        ) : (
          <Icon size={20} strokeWidth={1.9} className="relative" />
        )}
      </span>
      <span
        className={cx(
          'text-[12px] leading-4 font-bold whitespace-nowrap',
          state === 'todo' || state === 'off' ? 'text-text-faint' : state === 'fail' ? 'text-alert' : 'text-text',
        )}
      >
        {SHORT[label]}
        <span className="sr-only">{NOTE[state]}</span>
      </span>
    </div>
  )
}

function Link({ state, running }: { state: NodeState; running: boolean }) {
  const full = state === 'done'
  const half = state === 'active' || state === 'fail'
  return (
    <span aria-hidden className="mt-[18px] -mx-1 h-1 w-8 shrink-0 overflow-hidden rounded-full bg-line-strong/30">
      <span
        className={cx(
          'block h-full origin-left rounded-full transition-transform duration-500 ease-out motion-reduce:transition-none',
          state === 'fail' ? 'bg-alert' : 'bg-gradient-to-r from-brand to-brand-blue',
          half && running && 'gen-shimmer',
        )}
        style={{ transform: `scaleX(${full ? 1 : half ? 0.45 : 0})` }}
      />
    </span>
  )
}
