// 앱 어디서든 요소에 title 속성을 달면 브라우저 기본 말풍선 대신 <Tooltip> 과 같은 말풍선이 뜨게 한다. 앱 루트에 한 번만 둔다.
// 요소가 처음 가리켜질 때 title 을 data-title 로 옮겨 기본 말풍선을 막는다. 글자가 없는 아이콘 버튼은 title 을 aria-label 로 이어 준다.
// (iframe 의 title 은 접근성 이름이라 건드리지 않는다.)
import { useCallback, useEffect, useState } from 'react'
import { TooltipBubble } from './Tooltip'
import { useCloseOnViewportChange } from './useCloseOnViewportChange'

const SELECTOR = '[title]:not(iframe),[data-title]'

interface Shown {
  el: Element
  text: string
}

/** title 을 data-title 로 옮기고 그 글자를 돌려준다 */
function takeTitle(el: Element): string | null {
  const title = el.getAttribute('title')
  if (title !== null) {
    if (title && !el.hasAttribute('aria-label') && !el.textContent?.trim()) el.setAttribute('aria-label', title)
    el.setAttribute('data-title', title)
    el.removeAttribute('title')
  }
  return el.getAttribute('data-title') || null
}

function targetOf(node: EventTarget | null): Shown | null {
  const el = node instanceof Element ? node.closest(SELECTOR) : null
  const text = el ? takeTitle(el) : null
  return el && text ? { el, text } : null
}

export function TitleTooltips() {
  const [shown, setShown] = useState<Shown | null>(null)
  const [anchor, setAnchor] = useState<DOMRect | null>(null)

  const hide = useCallback(() => {
    setShown(null)
    setAnchor(null)
  }, [])

  useEffect(() => {
    const open = (node: EventTarget | null) => {
      const next = targetOf(node)
      if (!next) return
      setShown(next)
      setAnchor(next.el.getBoundingClientRect())
    }
    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') open(e.target)
    }
    const onOut = (e: PointerEvent) => {
      const el = e.target instanceof Element ? e.target.closest(SELECTOR) : null
      if (el && !(e.relatedTarget instanceof Node && el.contains(e.relatedTarget))) hide()
    }
    const onFocusIn = (e: FocusEvent) => open(e.target)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && hide()
    document.addEventListener('pointerover', onOver)
    document.addEventListener('pointerout', onOut)
    document.addEventListener('pointerdown', hide)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', hide)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerover', onOver)
      document.removeEventListener('pointerout', onOut)
      document.removeEventListener('pointerdown', hide)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', hide)
      document.removeEventListener('keydown', onKey)
    }
  }, [hide])
  useCloseOnViewportChange(anchor !== null, hide)

  return shown && anchor ? <TooltipBubble anchor={anchor}>{shown.text}</TooltipBubble> : null
}
