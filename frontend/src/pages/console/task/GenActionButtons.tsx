import { FilePlus2, Layers } from 'lucide-react'
import { cx } from '../../../components/cx'
import { ButtonLink } from '../../../components/ui'
import { generatingHref } from '../../../data/taskGenJobs'
import { useGenJobs } from './useGenJobs'

export type GenButtonSize = 'lg' | 'md'
const SIZE: Record<GenButtonSize, string> = {
  lg: 'h-12 px-6 text-[16px]',
  md: 'h-10 px-5 text-[15px]',
}

export function CreateTaskButton({ size = 'md', className }: { size?: GenButtonSize; className?: string }) {
  return (
    <ButtonLink
      to="/console/tasks/new"
      variant="primary"
      data-testid="create-task-btn"
      className={cx('rounded-full shadow-[0_12px_32px_-12px_rgb(108_71_255/0.7)]', SIZE[size], className)}
    >
      <FilePlus2 size={size === 'lg' ? 18 : 16} aria-hidden /> 과제 만들기
    </ButtonLink>
  )
}

export function GeneratingButton({ size = 'md', className }: { size?: GenButtonSize; className?: string }) {
  const { active } = useGenJobs()
  const live = active > 0
  return (
    <span className={cx('relative inline-flex', className)}>
      {live && (
        <span aria-hidden className="absolute -inset-1 rounded-full bg-brand-gradient opacity-25 blur-md motion-safe:animate-pulse" />
      )}
      <ButtonLink
        to={generatingHref()}
        variant="secondary"
        data-testid="generating-btn"
        data-live={live}
        aria-label={live ? `만드는 중인 과제, 진행 중 ${active}개` : '만드는 중인 과제'}
        className={cx(
          'relative gap-2 rounded-full border-transparent bg-[linear-gradient(#fff,#fff)_padding-box,linear-gradient(120deg,#8b5cf6,#6c47ff_45%,#2f5bea)_border-box] font-bold',
          live ? 'text-brand shadow-[0_8px_26px_-10px_rgb(108_71_255/0.55)]' : 'text-text-muted hover:text-text',
          SIZE[size],
        )}
      >
        {live ? (
          <span aria-hidden className="relative inline-flex size-2.5">
            <span className="absolute inline-flex size-full rounded-full bg-brand opacity-60 motion-safe:animate-ping" />
            <span className="relative inline-flex size-2.5 rounded-full bg-brand" />
          </span>
        ) : (
          <Layers size={size === 'lg' ? 18 : 16} aria-hidden />
        )}
        만드는 중인 과제
        {live && (
          <span
            data-testid="gen-badge"
            className="tnum inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-gradient px-1.5 font-mono text-[13px] font-bold text-on-accent"
          >
            {active}
          </span>
        )}
      </ButtonLink>
    </span>
  )
}
