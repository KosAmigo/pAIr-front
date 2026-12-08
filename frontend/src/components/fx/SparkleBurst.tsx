import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { duration, easing, useShouldAnimate } from '../../lib/motion'
import { cx } from '../cx'

type Burst = { id: number; x: number; y: number }
const SPARKS = 10
const COLORS = ['#8b5cf6', '#6c47ff', '#2f5bea', '#ffffff']

export function SparkleBurst({ children, className, disabled }: { children: ReactNode; className?: string; disabled?: boolean }) {
  const run = useShouldAnimate()
  const [bursts, setBursts] = useState<Burst[]>([])
  const seq = useRef(0)
  const host = useRef<HTMLSpanElement>(null)
  const fire = (x: number, y: number) => {
    if (!run || disabled) return
    const id = ++seq.current
    setBursts((b) => [...b.slice(-2), { id, x, y }])
    window.setTimeout(() => setBursts((b) => b.filter((v) => v.id !== id)), 900)
  }
  const onPointerDown = (e: PointerEvent) => {
    const r = host.current?.getBoundingClientRect()
    if (r) fire(e.clientX - r.left, e.clientY - r.top)
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    const r = host.current?.getBoundingClientRect()
    if (r) fire(r.width / 2, r.height / 2)
  }
  return (
    <span
      ref={host}
      data-disabled={disabled || undefined}
      onPointerDownCapture={onPointerDown}
      onKeyDownCapture={onKeyDown}
      className={cx('fx-btn-glow relative inline-flex', className)}
    >
      {children}
      <span aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
        <AnimatePresence>
          {bursts.map((b) => (
            <span key={b.id} className="absolute" style={{ left: b.x, top: b.y }}>
              <motion.span
                className="absolute -top-5 -left-5 size-10 rounded-full border-2 border-white/80"
                initial={{ scale: 0.2, opacity: 0.9 }}
                animate={{ scale: 2.2, opacity: 0 }}
                transition={{ duration: duration.slow, ease: easing.expo }}
              />
              {Array.from({ length: SPARKS }, (_, i) => {
                const a = (i / SPARKS) * Math.PI * 2 + (b.id % 3) * 0.3
                const r = 26 + (i % 3) * 10
                const s = i % 4 === 0 ? 7 : 5
                return (
                  <motion.span
                    key={i}
                    className={cx('absolute rounded-full', i % 4 === 0 && 'rotate-45 rounded-[2px]')}
                    style={{
                      width: s,
                      height: s,
                      left: -s / 2,
                      top: -s / 2,
                      background: COLORS[i % COLORS.length],
                      boxShadow: `0 0 8px ${COLORS[i % 3]}`,
                    }}
                    initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                    animate={{ x: Math.cos(a) * r, y: Math.sin(a) * r, scale: 0, opacity: 0 }}
                    transition={{ duration: duration.slow + (i % 3) * 0.08, ease: easing.expo }}
                  />
                )
              })}
            </span>
          ))}
        </AnimatePresence>
      </span>
    </span>
  )
}
