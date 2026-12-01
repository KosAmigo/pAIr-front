// 상세 머리의 진행 표시: 제목 옆의 단계 아이콘 줄(GenStepIcons)과 칩 아래 한 줄 문장(GenStatusLine).
// 지금 단계는 빛나는 링이 돌고 퍼지며(움직임 줄이기에서는 정지), 끝난 단계는 체크, 남은 단계는 흐리게, 실패 단계는 빨간 X.
// 막대·작은 단계 줄은 이 표시 하나로 합쳤다. 높이는 상태가 바뀌어도 그대로다.
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { X } from 'lucide-react'
import { cx } from '../../../components/cx'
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
/** 아이콘 아래 글자는 짧게. "중"은 지금 단계의 세부 문구에서만 쓴다 */
const SHORT: Record<GenStep, string> = { '생성 중': '생성', '확인 중': '확인', '다시 생성 중': '재생성', '저장 중': '저장' }

/** 보라→파랑 반투명 유리 원. 위쪽 흰 하이라이트 + 은은한 보라 글로우 (검수하기 버튼 그라데이션과 같은 색 계열) */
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
          state === 'fail' && 'bg-alert/15 text-alert ring-1 ring-alert/30 shadow-[inset_0_1px_0_rgb(255_255_255/0.6),0_4px_14px_rgb(220_38_38/0.15)]',
          (state === 'todo' || state === 'off') && 'border border-dashed border-line-strong bg-white/30 text-text-faint/70 backdrop-blur-sm',
          state === 'off' && 'opacity-60',
        )}
      >
        {active && spin && (
          <>
            {/* 바깥으로 숨 쉬듯 퍼지는 빛 */}
            <span className="absolute -inset-1.5 -z-10 animate-[pulse_2.4s_ease-in-out_infinite] rounded-full bg-gradient-to-br from-brand/30 to-brand-blue/30 blur-md motion-reduce:animate-none" />
            {/* 보라→파랑 그라데이션 링이 천천히 돈다 */}
            <span
              className="absolute inset-0 animate-[spin_3.2s_linear_infinite] rounded-full bg-[conic-gradient(from_0deg,transparent_0%,rgb(108_71_255)_45%,rgb(47_91_234)_75%,transparent_100%)] [mask:radial-gradient(farthest-side,transparent_calc(100%-2.5px),#000_calc(100%-2px))] motion-reduce:animate-none"
            />
          </>
        )}
        {active && !spin && <span className="absolute inset-0 rounded-full border-2 border-brand/40" />}
        {state === 'done' ? (
          <>
            {/* 끝나는 순간 한 번만: 원에서 빛이 퍼지고 체크가 그려진다 */}
            <motion.span
              className="absolute inset-0 rounded-full bg-gradient-to-br from-brand/40 to-brand-blue/40"
              initial={{ scale: 1, opacity: 0.7 }}
              animate={{ scale: 1.9, opacity: 0 }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
            />
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className="relative">
              <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, ease: 'easeOut', delay: 0.1 }} />
            </svg>
          </>
        ) : state === 'fail' ? (
          <X size={20} strokeWidth={3} />
        ) : active && spin ? (
          <motion.span className="relative inline-flex" animate={{ y: [0, -1.5, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}>
            <Icon size={20} strokeWidth={1.9} />
          </motion.span>
        ) : (
          <Icon size={20} strokeWidth={1.9} className="relative" />
        )}
      </span>
      <span className={cx('text-[12px] leading-4 font-bold whitespace-nowrap', state === 'todo' || state === 'off' ? 'text-text-faint' : state === 'fail' ? 'text-alert' : 'text-text')}>
        {SHORT[label]}
        <span className="sr-only">{NOTE[state]}</span>
      </span>
    </div>
  )
}

/** 단계 사이 선: 끝난 구간은 보라→파랑 그라데이션, 지금 구간은 빛이 흐르는 반쯤, 나머지는 옅은 반투명 */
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
