import { useEffect, useRef } from 'react'
import { animate } from 'motion/react'
import { duration, easing, useShouldAnimate } from '../../lib/motion'

/**
 * 값이 바뀔 때마다 이전 값에서 새 값까지 세어 가는 숫자 (CountUp 은 처음 한 번, 이것은 바뀔 때마다).
 * 글자는 DOM 에 직접 써서 매 프레임 다시 그리지 않는다. 움직임 줄이기에서는 바로 새 값.
 */
export function TweenNumber({ value, format, className }: { value: number; format: (n: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const last = useRef(value)
  const run = useShouldAnimate({ essential: true })
  const fmt = useRef(format)
  useEffect(() => {
    fmt.current = format
  })
  useEffect(() => {
    const el = ref.current
    const from = last.current
    last.current = value
    if (!el) return
    if (!run || from === value) {
      el.textContent = fmt.current(value)
      return
    }
    const c = animate(from, value, {
      duration: duration.crawl,
      ease: easing.expo,
      onUpdate: (v) => (el.textContent = fmt.current(v)),
      onComplete: () => (el.textContent = fmt.current(value)),
    })
    return () => c.stop()
  }, [value, run])
  return (
    <span ref={ref} className={className}>
      {format(value)}
    </span>
  )
}
