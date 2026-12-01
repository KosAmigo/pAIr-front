import type { ElementType, HTMLAttributes } from 'react'
import { cx } from '../cx'
import { useOnStage } from './stage'

export function Glass({
  as: Tag = 'div',
  tone,
  className,
  ...rest
}: HTMLAttributes<HTMLElement> & { as?: ElementType; tone?: 'light' | 'stage' }) {
  const onStage = useOnStage()
  const t = tone ?? (onStage ? 'stage' : 'light')
  return <Tag className={cx(t === 'stage' ? 'glass-stage' : 'glass', className)} {...rest} />
}
