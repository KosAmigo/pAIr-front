import { useRef, type KeyboardEvent } from 'react'
import { LayoutGroup, motion } from 'motion/react'
import { cx } from './cx'
import { springs } from '../lib/motion'

export type SlideTab<T extends string> = { id: T; label: string; count?: number; urgent?: boolean }

/** 탭 id 와 패널이 서로 가리킬 때 쓰는 id */
export const slideTabId = (group: string, id: string) => `${group}-tab-${id}`
export const slidePanelId = (group: string) => `${group}-panel`

/**
 * 콘솔 왼쪽 메뉴와 같은 선택 표시(테두리, 흰 배경, 은은한 빛, 같은 반경)로 움직이는 탭.
 * 만드는 중 과제 화면의 진행 중/완료됨 탭(GenListTabs)과 같은 방식이다. 빛이 잘리지 않게 스크롤 영역을 쓰지 않는다.
 * urgent 면 숫자 배지가 경고색이다.
 */
export function SlideTabs<T extends string>({ group, label, value, onChange, tabs }: { group: string; label: string; value: T; onChange: (v: T) => void; tabs: SlideTab<T>[] }) {
  const listRef = useRef<HTMLDivElement>(null)
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.findIndex((t) => t.id === value)
    const next = e.key === 'ArrowRight' ? (i + 1) % tabs.length : e.key === 'ArrowLeft' ? (i - 1 + tabs.length) % tabs.length : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -1
    if (next < 0) return
    e.preventDefault()
    onChange(tabs[next].id)
    listRef.current?.querySelector<HTMLElement>(`#${slideTabId(group, tabs[next].id)}`)?.focus()
  }
  return (
    <LayoutGroup id={`${group}-tabs`}>
      <div ref={listRef} role="tablist" aria-label={label} onKeyDown={onKeyDown} className="flex items-center gap-1">
        {tabs.map((t) => {
          const on = t.id === value
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={slideTabId(group, t.id)}
              aria-selected={on}
              aria-controls={slidePanelId(group)}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(t.id)}
              className={cx(
                'relative flex h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-[14px] font-medium whitespace-nowrap outline-none transition-colors duration-200 focus-visible:ring-4 focus-visible:ring-brand/30 motion-reduce:transition-none',
                on ? 'text-text' : 'text-text-muted hover:bg-brand/[0.06] hover:text-text',
              )}
            >
              {on && (
                <motion.span
                  layoutId={`${group}-tab-bg`}
                  transition={springs.snappy}
                  aria-hidden
                  className="absolute inset-0 -z-0 rounded-lg border border-brand/25 bg-white shadow-[0_0_24px_-6px_rgb(108_71_255/0.45)]"
                />
              )}
              <span className="relative font-extrabold">{t.label}</span>
              {typeof t.count === 'number' && t.count > 0 && (
                <span
                  className={cx(
                    'tnum relative inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-mono text-[11px] leading-none font-bold',
                    t.urgent ? 'bg-alert text-white shadow-[0_4px_10px_-4px_rgb(204_38_54/0.7)]' : on ? 'bg-brand-gradient text-white shadow-[0_4px_10px_-4px_rgb(108_71_255/0.7)]' : 'bg-text/8 text-text-muted',
                  )}
                >
                  {t.count}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </LayoutGroup>
  )
}
