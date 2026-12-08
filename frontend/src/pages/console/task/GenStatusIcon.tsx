import type { ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  CodeXml,
  Hourglass,
  ListOrdered,
  PenLine,
  RotateCcw,
  ShieldCheck,
  SquareTerminal,
  Trash2,
  X,
} from 'lucide-react'
import { cx } from '../../../components/cx'
import { isWaitingKind, type StatusKind } from '../../../data/taskGenJobs'

/** 카드 왼쪽, 직군 아이콘 바로 아래의 작은 원. 지금 하는 일 모양으로 아이콘 안에서만 움직인다. 읽어 주는 글은 카드의 role=status 하나라 여기는 숨긴다 */

const WORKING = 'bg-brand/10 text-brand ring-brand/25 shadow-[0_0_12px_-2px_rgb(108_71_255/0.5)]'
const TONE: Record<StatusKind, string> = {
  write: WORKING,
  check: WORKING,
  run: WORKING,
  translate: WORKING,
  redo: WORKING,
  batch: 'bg-white text-text-muted ring-line-strong',
  queue: 'bg-white text-text-muted ring-line-strong',
  session: 'bg-white text-text-muted ring-line-strong',
  done: 'bg-signal/15 text-signal ring-signal/30',
  fail: 'bg-alert/10 text-alert ring-alert/30',
  cancel: 'bg-text/5 text-text-muted ring-line-strong',
  gone: 'bg-text/5 text-text-muted ring-line-strong',
}

const SIZE = 14

function Glyph({ kind, attempt }: { kind: StatusKind; attempt: number }): ReactNode {
  switch (kind) {
    case 'write':
      return <PenLine size={SIZE} strokeWidth={2.2} className="origin-bottom-left animate-[gen-pen_900ms_ease-in-out_infinite]" />
    case 'check':
      return (
        <span className="relative inline-flex size-full items-center justify-center overflow-hidden rounded-full">
          <ShieldCheck size={SIZE} strokeWidth={2.2} />
          <span className="absolute inset-x-1 top-1/2 h-[2px] animate-[gen-scan_1400ms_ease-in-out_infinite] rounded-full bg-gradient-to-r from-transparent via-brand to-transparent" />
        </span>
      )
    case 'run':
      return (
        <span className="relative inline-flex">
          <SquareTerminal size={SIZE} strokeWidth={2.2} />
          <span className="absolute right-[3px] bottom-[3px] h-[2px] w-[4px] animate-[gen-cursor_1000ms_steps(1,end)_infinite] bg-current" />
        </span>
      )
    case 'translate':
      return (
        <span className="relative inline-flex flex-col items-center">
          <CodeXml size={SIZE - 2} strokeWidth={2.2} className="-mt-0.5" />
          <span className="absolute -bottom-[3px] left-1/2 inline-flex h-2 w-2 -translate-x-1/2 items-center justify-center overflow-visible">
            <ArrowRight size={8} strokeWidth={3} className="absolute animate-[gen-arrow-r_1600ms_ease-in-out_infinite]" />
            <ArrowLeft size={8} strokeWidth={3} className="absolute animate-[gen-arrow-l_1600ms_ease-in-out_infinite]" />
          </span>
        </span>
      )
    case 'batch':
      return <Hourglass size={SIZE} strokeWidth={2.2} className="animate-[gen-flip_6s_ease-in-out_infinite]" />
    case 'queue':
      return <ListOrdered size={SIZE} strokeWidth={2.2} />
    case 'session':
      return <CalendarClock size={SIZE} strokeWidth={2.2} />
    case 'redo':
      return <RotateCcw key={attempt} size={SIZE} strokeWidth={2.4} className="animate-[gen-once-spin_700ms_ease-out_1]" />
    case 'done':
      return <Check size={SIZE} strokeWidth={3} className="animate-[gen-once-pop_360ms_ease-out_1]" />
    case 'fail':
      return <span className="animate-[gen-once-pop_360ms_ease-out_1] text-[15px] leading-none font-extrabold">!</span>
    case 'cancel':
      return <X size={SIZE} strokeWidth={2.6} />
    case 'gone':
      return <Trash2 size={SIZE - 1} strokeWidth={2.2} />
  }
}

export function GenStatusIcon({ kind, attempt = 1 }: { kind: StatusKind; attempt?: number }) {
  return (
    <span
      aria-hidden
      data-testid="gen-status-icon"
      data-kind={kind}
      className={cx('relative inline-flex size-7 shrink-0 items-center justify-center rounded-full ring-1', TONE[kind])}
    >
      {isWaitingKind(kind) && (
        <span
          data-testid="gen-status-ring"
          className="absolute -inset-[3px] animate-[spin_3.2s_linear_infinite] rounded-full bg-[conic-gradient(from_0deg,transparent_0%,rgb(108_71_255)_45%,rgb(47_91_234)_75%,transparent_100%)] [mask:radial-gradient(farthest-side,transparent_calc(100%-2px),#000_calc(100%-1.5px))]"
        />
      )}
      <Glyph kind={kind} attempt={attempt} />
    </span>
  )
}
