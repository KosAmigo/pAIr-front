import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MessageCircleQuestion, X } from 'lucide-react'
import { cx } from '../cx'
import { ReportAskPanel } from './ReportAskPanel'

/**
 * 리포트 화면 오른쪽 아래의 "리포트에 질문" 버튼과, 누르면 열리는 옆 패널(모바일은 아래 시트).
 * 리포트를 보면서 물어보는 용도라 배경을 막지 않고 겹쳐 띄운다(리포트는 그대로 스크롤된다).
 * 패널 안쪽(ReportAskPanel)은 닫혀 있어도 마운트된 채로 둬서, 닫았다 열어도 이 화면에서 한 질문과 답이 남는다.
 * 버튼은 공지(확성기) 버튼 왼쪽에 같은 높이로 놓아 겹치지 않는다. 열린 패널은 공지 버튼보다 위에 얹힌다
 */
export function ReportAskDrawer({ attemptId, creditCost }: { attemptId: string; creditCost: number | null }) {
  const [open, setOpen] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const panelId = useId()
  const rootRef = useRef<HTMLElement>(null)
  const launcherRef = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)

  // 열면 입력 칸으로, 닫으면 여는 버튼으로 포커스를 옮긴다
  useEffect(() => {
    if (open) rootRef.current?.querySelector('textarea')?.focus({ preventScroll: true })
    else if (wasOpen.current) launcherRef.current?.focus({ preventScroll: true })
    wasOpen.current = open
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  if (unavailable) return null
  // 페이지 안쪽의 쌓임 맥락(헤더 등)에 가려지지 않게 body 에 바로 그린다
  return createPortal(
    <>
      <button
        ref={launcherRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="리포트에 질문"
        inert={open}
        className="fixed right-[68px] bottom-4 z-[890] inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand px-4 text-[15px] font-semibold text-on-accent shadow-lg transition-[transform,background-color,box-shadow] duration-150 ease-out outline-none hover:shadow-xl focus-visible:ring-4 focus-visible:ring-brand/30 active:scale-[0.97] motion-reduce:transition-none max-sm:w-11 max-sm:px-0"
      >
        <MessageCircleQuestion size={20} strokeWidth={2} aria-hidden />
        <span className="max-sm:hidden">리포트에 질문</span>
      </button>
      <aside
        ref={rootRef}
        id={panelId}
        aria-label="리포트에 질문하기"
        inert={!open}
        className={cx(
          'fixed z-[950] flex flex-col bg-panel shadow-modal',
          'motion-reduce:transition-none',
          'max-md:inset-x-0 max-md:bottom-0 max-md:h-[min(78dvh,640px)] max-md:rounded-t-xl max-md:border-t max-md:border-line',
          'md:top-0 md:right-0 md:bottom-0 md:w-[420px] md:border-l md:border-line',
          // 열 때는 visibility 를 바로 켜야 곧바로 포커스를 줄 수 있어 transform 만 전환하고, 닫을 때만 visibility 를 전환 끝까지 미룬다
          open
            ? 'visible translate-x-0 translate-y-0 transition-transform duration-200 ease-out'
            : 'invisible transition-[transform,visibility] duration-150 ease-in max-md:translate-y-full md:translate-x-full',
        )}
      >
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-4">
          <MessageCircleQuestion size={18} strokeWidth={2} className="text-brand" aria-hidden />
          <h2 className="flex-1 text-[16px] font-bold text-text">리포트에 질문하기</h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="닫기"
            title="닫기 (Esc)"
            className="flex size-10 items-center justify-center rounded-md text-text-muted transition-colors outline-none hover:bg-panel-raised hover:text-text focus-visible:ring-4 focus-visible:ring-brand/30"
          >
            <X size={20} aria-hidden />
          </button>
        </header>
        <ReportAskPanel attemptId={attemptId} creditCost={creditCost} onUnavailable={() => setUnavailable(true)} />
      </aside>
    </>,
    document.body,
  )
}
