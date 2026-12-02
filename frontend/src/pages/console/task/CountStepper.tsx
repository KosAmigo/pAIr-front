import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { motion, useAnimationControls } from 'motion/react'
import { Minus, Plus } from 'lucide-react'
import { cx } from '../../../components/cx'
import { RollingNumber } from '../../../components/fx'
import { springs, useShouldAnimate } from '../../../lib/motion'

const HOLD_START_MS = 380
const HOLD_MIN_MS = 45

function clampInput(text: string, min: number, max: number, fallback: number): number {
  const t = text.trim()
  if (!/^\d+$/.test(t)) return fallback
  return Math.min(max, Math.max(min, Number(t)))
}

export function CountStepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (n: number) => void; label: string }) {
  const run = useShouldAnimate({ essential: true })
  const [text, setText] = useState<string | null>(null)
  const shake = useAnimationControls()
  const current = useRef(value)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => {
    current.current = value
  }, [value])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const stop = () => window.clearTimeout(timer.current)
  const step = (d: number) => {
    const next = Math.min(max, Math.max(min, current.current + d))
    if (next === current.current) return false
    current.current = next
    onChange(next)
    return true
  }
  const hold = (d: number) => (e: PointerEvent) => {
    if (e.button !== 0) return
    stop()
    if (!step(d)) return
    let delay = HOLD_START_MS
    const loop = () => {
      timer.current = window.setTimeout(() => {
        if (!step(d)) return
        delay = Math.max(HOLD_MIN_MS, delay * 0.78)
        loop()
      }, delay)
    }
    loop()
  }
  // 키보드(Enter·Space)로 누르면 click 의 detail 이 0. 마우스·터치는 pointerdown 에서 이미 움직였다
  const keyClick = (d: number) => (e: MouseEvent) => {
    if (e.detail === 0) step(d)
  }

  const cancelled = useRef(false)
  const commit = () => {
    if (cancelled.current) {
      cancelled.current = false // Esc 로 취소한 뒤의 blur 는 확정하지 않는다
      return
    }
    if (text === null) return
    const typed = Number(text.trim())
    const next = clampInput(text, min, max, value)
    setText(null)
    if (next !== value) onChange(next)
    if (run && /^\d+$/.test(text.trim()) && typed !== next) void shake.start({ x: [0, -5, 5, -3, 3, 0], transition: { duration: 0.36 } })
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault() // 폼 제출(주제 추천받기)로 넘어가지 않게
      commit()
    } else if (e.key === 'Escape') {
      cancelled.current = true
      setText(null)
      e.currentTarget.blur()
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      setText(null)
      step(e.key === 'ArrowUp' ? 1 : -1)
    }
  }

  const editing = text !== null
  const btn = (d: number, off: boolean, name: string) => (
    <motion.button
      type="button"
      aria-label={name}
      disabled={off}
      onPointerDown={hold(d)}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onClick={keyClick(d)}
      onContextMenu={(e) => e.preventDefault()}
      whileTap={run && !off ? { scale: 0.86 } : undefined}
      transition={springs.snappy}
      className={cx(
        'group/step inline-flex h-10 w-9 shrink-0 touch-manipulation items-center rounded-full text-text-muted outline-none select-none focus-visible:[&>span]:ring-4 focus-visible:[&>span]:ring-brand/30 disabled:cursor-not-allowed disabled:opacity-25',
        d < 0 ? 'justify-end' : 'justify-start',
      )}
    >
      <span className="inline-flex size-7 items-center justify-center rounded-full transition-[background-color,color,box-shadow] duration-150 group-enabled/step:group-hover/step:bg-brand/[0.07] group-enabled/step:group-hover/step:text-brand group-enabled/step:group-hover/step:shadow-[0_0_14px_-4px_rgb(108_71_255/0.5)]">
        {d < 0 ? <Minus size={16} strokeWidth={2.75} aria-hidden /> : <Plus size={16} strokeWidth={2.75} aria-hidden />}
      </span>
    </motion.button>
  )

  return (
    <div className="flex items-center gap-2">
      <div
        role="group"
        className="inline-flex h-10 items-center"
      >
        {btn(-1, value <= min, '하나 줄이기')}
        <motion.span animate={shake} className="group/num relative isolate inline-flex h-10 w-[34px] items-center justify-center">
          <span aria-hidden className={cx('bg-brand-gradient absolute inset-x-1 bottom-1 h-[2px] rounded-full transition-opacity duration-200 motion-reduce:transition-none', editing ? 'opacity-0' : 'opacity-60 group-hover/num:opacity-100')} />
          <span aria-hidden className={cx('choice-ring absolute inset-0 -z-10 rounded-[10px] transition-opacity duration-200 motion-reduce:transition-none', editing ? 'opacity-100' : 'opacity-0')} />
          <input
            aria-label={label}
            inputMode="numeric"
            autoComplete="off"
            maxLength={3}
            value={editing ? text : String(value)}
            onFocus={(e) => {
              setText(String(value))
              e.currentTarget.select()
            }}
            onChange={(e) => setText(e.target.value)}
            onBlur={commit}
            onKeyDown={onKey}
            className={cx(
              'tnum absolute inset-0 w-full cursor-text rounded-md bg-transparent text-center font-mono text-[17px] font-bold outline-none',
              editing ? 'text-text' : 'text-transparent caret-transparent',
            )}
          />
          {!editing && <RollingNumber value={value} className="pointer-events-none font-mono text-[17px] font-bold text-text" />}
        </motion.span>
        {btn(1, value >= max, '하나 늘리기')}
      </div>
      <span className="text-[13px] font-semibold whitespace-nowrap text-text-muted">
        최대 <span className="tnum font-mono">{max}</span>개
      </span>
    </div>
  )
}
