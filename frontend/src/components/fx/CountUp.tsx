import { useEffect, useRef, useState } from 'react'
import { animate, useInView } from 'motion/react'
import { duration, easing, ms, useShouldAnimate } from '../../lib/motion'

export function CountUp({
  value,
  decimals = 0,
  from = 0,
  grouping = false,
  className,
}: {
  value: number
  decimals?: number
  from?: number
  /** 천 단위 쉼표(1,240). 기본은 쓰지 않는다 */
  grouping?: boolean
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true })
  const run = useShouldAnimate()
  const [shown, setShown] = useState(from)
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    if (!run || !inView) return
    const c = animate(from, value, { duration: duration.count, ease: easing.expo, onUpdate: setShown, onComplete: () => setSettled(true) })
    return () => c.stop()
  }, [inView, run, value, from])
  // 진입 감지와 상관없이, 연출 시간 + 여유가 지나면 최종값으로 고정
  useEffect(() => {
    const t = window.setTimeout(() => setSettled(true), ms(duration.count) + 600)
    return () => window.clearTimeout(t)
  }, [value])
  const fmt = (n: number) => grouping
    ? n.toLocaleString('ko-KR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    : n.toFixed(decimals)
  const display = !run || settled ? value : shown
  return (
    <span ref={ref} className={className}>
      <span aria-hidden className="tnum">
        {fmt(display)}
      </span>
      <span className="sr-only">{fmt(value)}</span>
    </span>
  )
}
