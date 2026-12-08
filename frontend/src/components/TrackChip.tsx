import type { TaskType } from '../api'
import { TRACK_LABEL } from '../data/taskBoard'
import { TRACK_TONE } from '../pages/console/task/trackTone'
import { cx } from './cx'
import { TRACK_ICON } from './domainIcons'

export function TrackChip({ type, className }: { type: TaskType; className?: string }) {
  const track = type === 'biz' ? 'BIZ' : 'DEV'
  const Icon = type === 'biz' ? TRACK_ICON.BIZ : TRACK_ICON.DEV
  return (
    <span
      className={cx(
        'inline-flex h-[22px] items-center gap-1 rounded-sm px-1.5 text-[12px] font-semibold',
        TRACK_TONE[track].tile,
        className,
      )}
    >
      <Icon size={13} aria-hidden /> {TRACK_LABEL[track]}
    </span>
  )
}
