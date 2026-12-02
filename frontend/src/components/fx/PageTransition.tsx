import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { distance, duration, easing } from '../../lib/motion'

export function PageTransition({
  routeKey,
  stage = 'expressive',
  className,
  children,
}: {
  routeKey: string
  stage?: 'expressive' | 'focus'
  className?: string
  children: ReactNode
}) {
  const reduce = useReducedMotion()
  const calm = reduce || stage === 'focus'
  return (
    <motion.div
      key={routeKey}
      className={className}
      initial={{ opacity: 0, y: calm ? 0 : distance.app }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: calm ? duration.fast : duration.slow, ease: easing.expo }}
    >
      {children}
    </motion.div>
  )
}
