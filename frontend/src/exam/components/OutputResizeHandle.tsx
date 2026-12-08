import { useRef, useState } from 'react'
import { cx } from '../../components/cx'
import { EDITOR_MIN, OUTPUT_MIN } from '../hooks/useOutputHeight'

const KEY_STEP = 16

/** 출력 칸 위 경계의 가로 손잡이. 위아래로 끌거나 화살표 키로 높이를 바꾸고, 두 번 누르면 기본 높이로 돌아간다 */
export function OutputResizeHandle({ value, onResize, onReset }: { value: number; onResize: (h: number) => void; onReset: () => void }) {
  const drag = useRef<{ y: number; height: number; max: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  const measure = (handle: HTMLElement) => {
    const panel = handle.parentElement!
    return {
      height: panel.getBoundingClientRect().height,
      max: panel.getBoundingClientRect().height + panel.previousElementSibling!.getBoundingClientRect().height - EDITOR_MIN,
    }
  }
  const apply = (h: number, max: number) => onResize(Math.round(Math.max(OUTPUT_MIN, Math.min(h, max))))
  const end = () => {
    drag.current = null
    setDragging(false)
  }
  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label="출력 창 높이 조절"
      aria-valuenow={value}
      aria-valuemin={OUTPUT_MIN}
      tabIndex={0}
      title="출력 창 높이 조절 (두 번 누르면 기본 높이)"
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { y: e.clientY, ...measure(e.currentTarget) }
        setDragging(true)
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (d) apply(d.height - (e.clientY - d.y), d.max)
      }}
      onLostPointerCapture={end}
      onDoubleClick={onReset}
      onKeyDown={(e) => {
        const dir = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0
        if (!dir) return
        e.preventDefault()
        const m = measure(e.currentTarget)
        apply(m.height + dir * KEY_STEP, m.max)
      }}
      className={cx(
        'absolute inset-x-0 -top-0.5 z-20 h-1.5 cursor-row-resize touch-none outline-none select-none',
        'transition-colors duration-[120ms] hover:bg-brand/50 focus-visible:bg-brand/50',
        dragging && 'bg-brand/70',
      )}
    />
  )
}
