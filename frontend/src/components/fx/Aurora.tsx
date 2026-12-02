import { useRef } from 'react'
import { cx } from '../cx'
import { isLowEnd } from '../../lib/motion'
import { useInViewPause } from './useInViewPause'

export type AuroraVariant = 'full' | 'band' | 'stage'

export function Aurora({ variant, className }: { variant: AuroraVariant; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const paused = useInViewPause(ref) || isLowEnd()
  return (
    <div
      ref={ref}
      aria-hidden
      data-variant={variant}
      data-paused={paused}
      className={cx('fx-aurora z-0', variant === 'band' && 'bottom-auto h-80', className)}
    >
      <i />
      <i />
      <i />
    </div>
  )
}
