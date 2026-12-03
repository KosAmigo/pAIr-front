import { useRef, type KeyboardEvent } from 'react'
import { LayoutGroup, motion } from 'motion/react'
import { cx } from '../../../components/cx'
import { springs } from '../../../lib/motion'
import type { ListTab } from '../../../data/taskGenJobs'

export const LIST_TAB_ID: Record<ListTab, string> = { active: 'gen-list-tab-active', done: 'gen-list-tab-done' }
export const LIST_PANEL_ID = 'gen-list-panel'

type Item = { id: ListTab; label: string; count: number; dot?: boolean }

/** 진행 중 / 완료됨 전환. 선택 표시는 콘솔 왼쪽 메뉴와 같은 모양(테두리, 배경, 은은한 빛, 같은 반경). 빛이 잘리지 않게 스크롤 영역을 쓰지 않는다 */
export function GenListTabs({ value, onChange, active, done, unreadDone }: { value: ListTab; onChange: (t: ListTab) => void; active: number; done: number; unreadDone: boolean }) {
  const listRef = useRef<HTMLDivElement>(null)
  const items: Item[] = [
    { id: 'active', label: '진행 중', count: active },
    { id: 'done', label: '완료됨', count: done, dot: unreadDone },
  ]
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = items.findIndex((t) => t.id === value)
    const next = e.key === 'ArrowRight' ? (i + 1) % items.length : e.key === 'ArrowLeft' ? (i - 1 + items.length) % items.length : e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : -1
    if (next < 0) return
    e.preventDefault()
    onChange(items[next].id)
    listRef.current?.querySelector<HTMLElement>(`#${LIST_TAB_ID[items[next].id]}`)?.focus()
  }

  return (
    <LayoutGroup id="gen-list-tabs">
      <div ref={listRef} role="tablist" aria-label="작업 목록" data-testid="gen-summary" onKeyDown={onKeyDown} className="flex items-center gap-1">
        {items.map((t) => {
          const on = t.id === value
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={LIST_TAB_ID[t.id]}
              data-testid={t.id === 'done' ? 'gen-ended-head' : 'gen-active-tab'}
              aria-selected={on}
              aria-controls={LIST_PANEL_ID}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(t.id)}
              className={cx(
                'relative flex h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-[14px] font-medium whitespace-nowrap outline-none transition-colors duration-200 focus-visible:ring-4 focus-visible:ring-brand/30 motion-reduce:transition-none',
                on ? 'text-text' : 'text-text-muted hover:bg-brand/[0.06] hover:text-text',
              )}
            >
              {on && (
                <motion.span
                  layoutId="gen-list-tab-bg"
                  transition={springs.snappy}
                  aria-hidden
                  className="absolute inset-0 -z-0 rounded-lg border border-brand/25 bg-white shadow-[0_0_24px_-6px_rgb(108_71_255/0.45)]"
                />
              )}
              <span className="relative font-extrabold">{t.label}</span>
              {t.count > 0 && (
                <span
                  data-testid={t.id === 'done' ? 'gen-ended-count' : undefined}
                  className={cx('tnum relative inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-mono text-[11px] leading-none font-bold', on ? 'bg-brand-gradient text-white shadow-[0_4px_10px_-4px_rgb(108_71_255/0.7)]' : 'bg-text/8 text-text-muted')}
                >
                  {t.count}
                </span>
              )}
              {t.dot && (
                <span data-testid="gen-done-dot" className="relative size-2 rounded-full bg-brand-gradient shadow-[0_0_8px_rgb(108_71_255/0.8)]">
                  <span className="sr-only">안 본 작업 있음</span>
                </span>
              )}
            </button>
          )
        })}
      </div>
    </LayoutGroup>
  )
}
