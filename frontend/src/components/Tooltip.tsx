// 기본 title 말풍선 대신 쓰는 툴팁. 마우스를 올리거나 키보드로 포커스하면 화면 스타일에 맞춘 말풍선이 뜬다.
// 말풍선은 body 로 띄워서 부모의 overflow-hidden 에 잘리지 않고, 화면 가장자리에서는 안쪽으로 밀어 넣는다.
// 비활성(disabled) 버튼은 마우스 이벤트가 오지 않으므로 버튼이 아니라 이 래퍼가 이벤트를 받는다.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cx } from './cx'

const GAP = 8
const MARGIN = 8

interface TooltipProps {
  /** 없으면(undefined·빈 글자) 말풍선 없이 children 만 그린다 */
  label?: ReactNode
  children: ReactNode
  /** 래퍼 모양(레이아웃). 생략하면 inline-flex */
  className?: string
}

interface Placed {
  top: number
  left: number
}

export function Tooltip({ label, children, className }: TooltipProps) {
  const [anchor, setAnchor] = useState<DOMRect | null>(null)
  const [placed, setPlaced] = useState<Placed | null>(null)
  const wrapRef = useRef<HTMLSpanElement>(null)
  const tipRef = useRef<HTMLSpanElement>(null)
  const enabled = label !== undefined && label !== null && label !== false && label !== ''

  const show = () => {
    if (enabled && wrapRef.current) setAnchor(wrapRef.current.getBoundingClientRect())
  }
  const hide = () => {
    setAnchor(null)
    setPlaced(null)
  }

  // 위에 놓되, 위가 모자라면 아래로. 좌우는 화면 안으로 밀어 넣는다
  useLayoutEffect(() => {
    if (!anchor || !tipRef.current) return
    const { width, height } = tipRef.current.getBoundingClientRect()
    const left = Math.min(Math.max(anchor.left + anchor.width / 2 - width / 2, MARGIN), window.innerWidth - width - MARGIN)
    const above = anchor.top - height - GAP
    setPlaced({ left, top: above >= MARGIN ? above : anchor.bottom + GAP })
  }, [anchor, label])

  // 스크롤·창 크기 변경으로 자리가 어긋나면 닫는다. 말풍선이 떠 있는 동안 라벨이 사라져도 닫는다
  useEffect(() => {
    if (!anchor) return
    const close = () => hide()
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [anchor])

  return (
    <span
      ref={wrapRef}
      className={className ?? 'inline-flex'}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onClick={hide}
    >
      {children}
      {anchor &&
        enabled &&
        createPortal(
          <span
            ref={tipRef}
            role="tooltip"
            style={{ top: placed?.top ?? 0, left: placed?.left ?? 0, visibility: placed ? 'visible' : 'hidden' }}
            className={cx(
              'pointer-events-none fixed z-[60] flex max-w-[280px] items-center gap-2 rounded-md border border-line bg-panel px-2.5 py-1.5',
              'text-[13px] leading-5 font-medium text-text shadow-modal',
            )}
          >
            {label}
          </span>,
          document.body,
        )}
    </span>
  )
}
