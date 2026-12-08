import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { LayoutGroup, motion } from 'motion/react'
import type { LucideIcon } from 'lucide-react'
import { cx } from '../../../components/cx'
import { springs } from '../../../lib/motion'
import { panelId, tabId } from './genShared'

export type GenTabItem = {
  id: string
  icon: LucideIcon
  label: ReactNode
  pending?: boolean
  working?: boolean
}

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
    const next =
      e.key === 'ArrowRight'
        ? (i + 1) % items.length
        : e.key === 'ArrowLeft'
          ? (i - 1 + items.length) % items.length
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? last
              : -1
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
        className="-mx-6 -my-5 flex gap-1 overflow-x-auto px-6 py-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
                'relative flex h-11 shrink-0 items-center gap-2.5 rounded-lg px-3.5 text-[15px] font-medium whitespace-nowrap outline-none transition-colors duration-200 focus-visible:ring-4 focus-visible:ring-stage-brand/30 motion-reduce:transition-none',
                on
                  ? 'text-stage-text'
                  : cx('hover:bg-stage-raised/60 hover:text-stage-text', t.pending ? 'text-stage-faint' : 'text-stage-muted'),
              )}
            >
              {on && (
                <motion.span
                  layoutId="gen-tab-bg"
                  transition={springs.snappy}
                  aria-hidden
                  className="absolute inset-0 -z-0 rounded-lg border border-stage-line bg-stage-raised shadow-[0_0_24px_-6px_color-mix(in_srgb,var(--color-stage-brand)_60%,transparent)]"
                />
              )}
              <t.icon size={18} strokeWidth={1.75} aria-hidden className={cx('relative shrink-0', on && 'text-stage-brand')} />
              <span className="relative inline-flex items-center gap-1.5">{t.label}</span>
              {t.working && (
                <span aria-hidden className="relative size-1.5 animate-pulse rounded-full bg-stage-brand motion-reduce:animate-none" />
              )}
            </button>
          )
        })}
      </div>
    </LayoutGroup>
  )
}
