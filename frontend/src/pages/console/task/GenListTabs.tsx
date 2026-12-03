import { useRef, type KeyboardEvent } from 'react'
import { LayoutGroup, motion } from 'motion/react'
import { CircleCheckBig, LoaderCircle } from 'lucide-react'
import { cx } from '../../../components/cx'
import { springs, useShouldAnimate } from '../../../lib/motion'
import type { ListTab } from '../../../data/taskGenJobs'

export const LIST_TAB_ID: Record<ListTab, string> = { active: 'gen-list-tab-active', done: 'gen-list-tab-done' }
export const LIST_PANEL_ID = 'gen-list-panel'

type Item = { id: ListTab; label: string; count: number; dot?: boolean }

/**
 * 진행 중 / 완료됨 전환. 기준 모양은 콘솔 오른쪽 위의 탭 전환(PillTabs): 유리 알약 틀 안에서 보라 그라데이션 알약이 미끄러져 옮겨 간다.
 * 탭 두 개가 줄 폭을 반반 나눠 쓰고(넓고 높게), 글자가 바뀌어도 폭이 변하지 않는다.
 */
export function GenListTabs({ value, onChange, active, done, unreadDone }: { value: ListTab; onChange: (t: ListTab) => void; active: number; done: number; unreadDone: boolean }) {
  const listRef = useRef<HTMLDivElement>(null)
  const run = useShouldAnimate()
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
      <div ref={listRef} role="tablist" aria-label="작업 목록" data-testid="gen-summary" onKeyDown={onKeyDown} className="glass isolate grid min-w-0 flex-1 grid-cols-2 gap-1 rounded-full p-1.5">
        {items.map((t) => {
          const on = t.id === value
          const Icon = t.id === 'active' ? LoaderCircle : CircleCheckBig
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
                'relative flex h-12 min-w-0 items-center justify-center gap-2 rounded-full px-4 text-[15px] whitespace-nowrap outline-none transition-[color,transform] duration-200 focus-visible:ring-4 focus-visible:ring-brand/30 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100',
                on ? 'text-on-accent' : 'text-text-muted hover:text-text',
              )}
            >
              {on && (
                <motion.span
                  layoutId="gen-list-tab-pill"
                  transition={run ? springs.snappy : { duration: 0 }}
                  aria-hidden
                  className="bg-brand-gradient absolute inset-0 z-0 rounded-full shadow-[0_8px_24px_-8px_rgb(108_71_255/0.6)]"
                />
              )}
              <Icon size={17} aria-hidden className={cx('relative z-10 shrink-0', on ? 'opacity-100' : 'opacity-60')} />
              <span className="relative z-10 font-extrabold">{t.label}</span>
              {t.count > 0 && (
                <span
                  data-testid={t.id === 'done' ? 'gen-ended-count' : undefined}
                  className={cx(
                    'tnum relative z-10 inline-flex h-6 min-w-6 items-center justify-center rounded-full px-2 font-mono text-[13px] leading-none font-bold transition-colors duration-200',
                    on ? 'bg-white/25 text-on-accent' : 'bg-text/8 text-text-muted',
                  )}
                >
                  {t.count}
                </span>
              )}
              {t.dot && (
                <span data-testid="gen-done-dot" className={cx('relative z-10 size-2.5 rounded-full', on ? 'bg-white shadow-[0_0_8px_rgb(255_255_255/0.9)]' : 'bg-brand-gradient shadow-[0_0_8px_rgb(108_71_255/0.8)]')}>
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
