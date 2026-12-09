import type { ReactNode } from 'react'
import { FileText } from 'lucide-react'
import { KIND_ICON } from './taskKindIcons'
import { cx } from './cx'
import { LEVEL_PIPS, type Level } from './taskLevel'

export function LevelPips({
  level,
  stage,
  label,
  ariaLabel,
}: {
  level: Level
  stage?: boolean
  /** 막대 옆 글자. 없으면 난이도 이름 */
  label?: ReactNode
  ariaLabel?: string
}) {
  const n = LEVEL_PIPS[level]
  return (
    <span className="inline-flex items-center gap-1.5" aria-label={ariaLabel ?? `난이도 ${level}`}>
      <span className="flex gap-0.5" aria-hidden>
        {[1, 2, 3].map((i) => (
          <span
            key={i}
            className={cx(
              'h-3 w-1.5 rounded-full',
              i <= n ? (stage ? 'bg-stage-brand' : 'bg-brand') : stage ? 'bg-stage-line' : 'bg-line-strong',
            )}
          />
        ))}
      </span>
      <span className={cx('text-[13px]', stage ? 'text-stage-muted' : 'text-text-muted')}>{label ?? level}</span>
    </span>
  )
}

export function KindTile({ kind, size = 36, vivid }: { kind: string; size?: number; vivid?: boolean }) {
  const Icon = KIND_ICON[kind] ?? FileText
  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-lg',
        vivid ? 'bg-brand-gradient text-white shadow-md' : 'border border-line bg-panel-raised text-text-muted',
      )}
    >
      <Icon size={Math.round(size * 0.5)} strokeWidth={1.9} />
    </span>
  )
}
