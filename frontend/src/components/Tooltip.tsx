// 기본 title 말풍선 대신 쓰는 툴팁. 마우스를 올리거나 키보드로 포커스하면 화면 스타일에 맞춘 말풍선이 뜬다.
// 말풍선은 body 로 띄워서 부모의 overflow-hidden 에 잘리지 않고, 화면 가장자리에서는 안쪽으로 밀어 넣는다.
// 비활성(disabled) 버튼은 마우스 이벤트가 오지 않으므로 버튼이 아니라 이 래퍼가 이벤트를 받는다.
// 이 파일은 말풍선 자체(TooltipBubble)와 <Tooltip> 래퍼를, TitleTooltips.tsx 는 title 속성 전체를 같은 말풍선으로 바꾸는 쪽을 맡는다.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useCloseOnViewportChange } from './useCloseOnViewportChange'

const GAP = 8
const MARGIN = 8

interface Placed {
  top: number
  left: number
}

/** 말풍선을 anchor 위(모자라면 아래)에 놓고, 좌우는 화면 안으로 밀어 넣은 자리를 돌려준다. 자리를 잡기 전에는 null */
function usePlacement(anchor: DOMRect | null, dep: unknown) {
  const tipRef = useRef<HTMLSpanElement>(null)
  const [placed, setPlaced] = useState<Placed | null>(null)
  useLayoutEffect(() => {
    if (!anchor || !tipRef.current) {
      setPlaced(null)
      return
    }
    const { width, height } = tipRef.current.getBoundingClientRect()
    const left = Math.min(Math.max(anchor.left + anchor.width / 2 - width / 2, MARGIN), window.innerWidth - width - MARGIN)
    const above = anchor.top - height - GAP
    setPlaced({ left, top: above >= MARGIN ? above : anchor.bottom + GAP })
  }, [anchor, dep])
  return { tipRef, placed }
}

export function TooltipBubble({ anchor, children }: { anchor: DOMRect; children: ReactNode }) {
  const { tipRef, placed } = usePlacement(anchor, children)
  return createPortal(
    <span
      ref={tipRef}
      role="tooltip"
      style={{ top: placed?.top ?? 0, left: placed?.left ?? 0, visibility: placed ? 'visible' : 'hidden' }}
      className="pointer-events-none fixed z-[100] flex max-w-[280px] items-center gap-2 rounded-md border border-line bg-panel px-2.5 py-1.5 text-[13px] leading-5 font-medium text-text shadow-modal"
    >
      {children}
    </span>,
    document.body,
  )
}

interface TooltipProps {
  /** 없으면(undefined·빈 글자) 말풍선 없이 children 만 그린다 */
  label?: ReactNode
  children: ReactNode
  /** 래퍼 모양(레이아웃). 생략하면 inline-flex */
  className?: string
}

export function Tooltip({ label, children, className }: TooltipProps) {
  const [anchor, setAnchor] = useState<DOMRect | null>(null)
  const wrapRef = useRef<HTMLSpanElement>(null)
  const enabled = label !== undefined && label !== null && label !== false && label !== ''

  const show = () => {
    if (enabled && wrapRef.current) setAnchor(wrapRef.current.getBoundingClientRect())
  }
  const hide = () => setAnchor(null)
  useCloseOnViewportChange(anchor !== null, hide)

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
      {anchor && enabled && <TooltipBubble anchor={anchor}>{label}</TooltipBubble>}
    </span>
  )
}
