// 만드는 중인 과제 상세의 위쪽 탭 줄 (DESIGN.md §7-9-2-1). 밑줄과 옅은 판이 탭 사이를 미끄러진다(layoutId).
// role=tablist/tab, 방향키·Home/End로 이동(고르면 바로 열림), 좁은 화면에서는 가로로 스크롤되고 고른 탭이 가운데로 온다.
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { LayoutGroup, motion } from 'motion/react'
import type { LucideIcon } from 'lucide-react'
import { cx } from '../../../components/cx'
import { springs } from '../../../lib/motion'

export type GenTabItem = {
  id: string
  icon: LucideIcon
  label: ReactNode
  /** 아직 안 나온 단계(옅게) */
  pending?: boolean
  /** 지금 만들고 있는 단계(점이 맥동) */
  working?: boolean
}

export const tabId = (id: string) => `gen-tab-${id}`
export const panelId = (id: string) => `gen-panel-${id}`

export function GenTabs({ items, value, onChange }: { items: GenTabItem[]; value: string; onChange: (id: string) => void }) {
  const listRef = useRef<HTMLDivElement>(null)

  // 고른 탭이 가려지지 않게 줄 안에서만 가로로 옮긴다(페이지는 움직이지 않는다)
  useEffect(() => {
    const list = listRef.current
    const el = list?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!list || !el) return
    const left = el.offsetLeft - (list.clientWidth - el.offsetWidth) / 2
    list.scrollTo({ left: Math.max(0, left), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [value])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = items.findIndex((t) => t.id === value)
    const last = items.length - 1
    const next = e.key === 'ArrowRight' ? (i + 1) % items.length : e.key === 'ArrowLeft' ? (i - 1 + items.length) % items.length : e.key === 'Home' ? 0 : e.key === 'End' ? last : -1
    if (next < 0) return
    e.preventDefault()
    onChange(items[next].id)
    listRef.current?.querySelector<HTMLElement>(`#${tabId(items[next].id)}`)?.focus()
  }

  return (
    <LayoutGroup id="gen-tabs">
      <div
        ref={listRef}
        role="tablist"
        aria-label="상세 보기"
        onKeyDown={onKeyDown}
        className="-mx-1 flex gap-0.5 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((t) => {
          const on = t.id === value
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={tabId(t.id)}
              aria-selected={on}
              aria-controls={panelId(t.id)}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(t.id)}
              className={cx(
                'relative inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-[14px] font-extrabold whitespace-nowrap outline-none transition-colors duration-200 focus-visible:ring-4 focus-visible:ring-brand/30 motion-reduce:transition-none',
                on ? 'text-text' : t.pending ? 'text-text-faint hover:text-text-muted' : 'text-text-muted hover:text-text',
              )}
            >
              {on && <motion.span layoutId="gen-tab-bg" transition={springs.snappy} aria-hidden className="absolute inset-0 -z-0 rounded-lg bg-brand-dim" />}
              {on && <motion.span layoutId="gen-tab-line" transition={springs.snappy} aria-hidden className="bg-brand-gradient absolute inset-x-3 -bottom-px h-0.5 rounded-full" />}
              <span className="relative inline-flex items-center gap-1.5">
                <motion.span key={on ? 'on' : 'off'} aria-hidden className="inline-flex" initial={on ? { scale: 0.6, rotate: -18 } : false} animate={{ scale: 1, rotate: 0 }} transition={springs.gentle}>
                  <t.icon size={16} strokeWidth={2.25} className={cx('transition-colors duration-200 motion-reduce:transition-none', on && 'text-brand')} />
                </motion.span>
                {t.label}
                {t.working && <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-brand motion-reduce:animate-none" />}
              </span>
            </button>
          )
        })}
      </div>
    </LayoutGroup>
  )
}
