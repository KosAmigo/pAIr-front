import { useRef, type ElementType, type HTMLAttributes } from 'react'
import { cx } from '../cx'
import { isLowEnd } from '../../lib/motion'
import { useInViewPause } from './useInViewPause'

export function GlowBorder({
  as: Tag = 'div',
  active = true,
  className,
  ...rest
}: HTMLAttributes<HTMLElement> & { as?: ElementType; active?: boolean }) {
  const ref = useRef<HTMLElement>(null)
  const paused = useInViewPause(ref) || isLowEnd()
  return <Tag ref={ref} data-paused={paused} className={cx(active && 'fx-glow-border', className)} {...rest} />
}
