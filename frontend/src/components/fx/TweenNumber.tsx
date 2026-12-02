import { useEffect, useRef } from 'react'
import { animate } from 'motion/react'
import { duration, easing, useShouldAnimate } from '../../lib/motion'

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
