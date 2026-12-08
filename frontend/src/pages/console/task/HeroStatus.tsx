import { motion, useReducedMotion } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import type { ConsoleTaskSummary } from '../../../consoleApi'
import { usageLock } from '../../../data/taskBoard'
import { distance, duration, easing } from '../../../lib/motion'
import { TaskStatusBadge } from '../common'
import { UsageChip, UsageToggle } from './UsageToggle'

export function HeroStatus({
  task,
  draft,
  onChanged,
  children,
}: {
  task: ConsoleTaskSummary
  draft: boolean
  onChanged: (s: ConsoleTaskSummary) => void
  children?: ReactNode
}) {
  const reduce = useReducedMotion()
  const item = {
    hidden: { opacity: 0, y: reduce ? 0 : distance.app / 2 },
    shown: { opacity: 1, y: 0, transition: { duration: reduce ? duration.fast : duration.normal, ease: easing.expo } },
  }
  if (!draft) {
    return (
      <motion.div
        initial="hidden"
        animate="shown"
        variants={{ shown: { transition: { staggerChildren: 0.07 } } }}
        className="flex min-h-[38px] flex-wrap items-center justify-end gap-x-2.5 gap-y-2"
        aria-label="상태와 용도"
        role="group"
      >
        <motion.span variants={item} className="inline-flex">
          <UsageChip usage={task.usage} lock={usageLock(task)} />
        </motion.span>
        {children && (
          <motion.span variants={item} className="inline-flex items-center gap-2">
            {children}
          </motion.span>
        )}
      </motion.div>
    )
  }
  return (
    <motion.div
      initial="hidden"
      animate="shown"
      variants={{ shown: { transition: { staggerChildren: 0.07 } } }}
      className="flex min-h-[38px] flex-wrap items-center justify-end gap-x-2.5 gap-y-2"
      aria-label="상태와 용도"
      role="group"
    >
      <motion.span variants={item} className="inline-flex">
        <TaskStatusBadge task={task} stage />
      </motion.span>
      <motion.span variants={item} aria-hidden className="inline-flex text-stage-faint">
        <ArrowRight size={14} />
      </motion.span>
      <motion.span variants={item} className="inline-flex">
        <UsageToggle task={task} onChanged={onChanged} compact />
      </motion.span>
      {children && (
        <motion.span variants={item} className="inline-flex items-center gap-2">
          {children}
        </motion.span>
      )}
    </motion.div>
  )
}
