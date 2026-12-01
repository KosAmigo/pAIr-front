import type { ReactNode } from 'react'
import { cx } from '../cx'
import { useOnStage } from './stage'

export function GradientText({ children, className }: { children: ReactNode; className?: string }) {
  const onStage = useOnStage()
  return <span className={cx(onStage ? 'text-brand-gradient-stage' : 'text-brand-gradient', className)}>{children}</span>
}
