import { useRef, type ReactNode } from 'react'
import { motion, useInView, useReducedMotion, type Variants } from 'motion/react'
import { distance, duration, easing, stagger as staggerTok } from '../../lib/motion'

type Tag = 'div' | 'section' | 'ul' | 'li' | 'header' | 'span' | 'tbody' | 'tr'
const VIEWPORT = { once: true, margin: '0px 0px -40px 0px' } as const

export function Reveal({
  as = 'div',
  delay = 0,
  y = distance.app,
  className,
  children,
}: {
  as?: Tag
  delay?: number
  y?: number
  className?: string
  children: ReactNode
}) {
  const reduce = useReducedMotion()
  const M = motion[as] as typeof motion.div
  return (
    <M
      className={className}
      initial={{ opacity: 0, y: reduce ? 0 : y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT}
      transition={{ duration: reduce ? duration.fast : duration.slow, ease: easing.expo, delay: reduce ? 0 : delay }}
    >
      {children}
    </M>
  )
}

export function RevealGroup({
  as = 'div',
  gap = staggerTok.normal,
  className,
  children,
}: {
  as?: Tag
  gap?: number
  className?: string
  children: ReactNode
}) {
  const M = motion[as] as typeof motion.div
  const v: Variants = { hidden: {}, shown: { transition: { staggerChildren: gap } } }
  // whileInView="shown"로 두면 나중에 새로 생기는 자식(검색을 지워 카드가 다시 나타남 등)은 부모의 'shown'을
  // 물려받지 못해 hidden(opacity 0)에 영영 멈춘다. 화면에 들어온 걸 상태로 기억해 animate로 내려 준다.
  const ref = useRef<HTMLElement>(null)
  const seen = useInView(ref, VIEWPORT)
  return (
    <M ref={ref as never} className={className} variants={v} initial="hidden" animate={seen ? 'shown' : 'hidden'}>
      {children}
    </M>
  )
}

export function RevealItem({ as = 'div', className, children }: { as?: Tag; className?: string; children: ReactNode }) {
  const reduce = useReducedMotion()
  const M = motion[as] as typeof motion.div
  const v: Variants = {
    hidden: { opacity: 0, y: reduce ? 0 : distance.app },
    shown: { opacity: 1, y: 0, transition: { duration: reduce ? duration.fast : duration.slow, ease: easing.expo } },
  }
  return (
    <M className={className} variants={v}>
      {children}
    </M>
  )
}
