// 감독 패널의 출처별 탭 (전체·브라우저·웹캠·휴대폰 캠). 탭마다 개수와 미확인 수를 배지로 보여 준다.
import { useRef } from 'react'
import { cx } from '../../components/cx'
import { EVENT_TABS, EVENT_TAB_LABEL, nextTabByKey, type EventTab, type TabCount } from './eventTabs'

export const tabId = (base: string, tab: EventTab) => `${base}-tab-${tab}`
export const panelId = (base: string) => `${base}-panel`

export function EventSourceTabs({
  base,
  value,
  counts,
  onChange,
}: {
  base: string
  value: EventTab
  counts: Record<EventTab, TabCount>
  onChange: (t: EventTab) => void
}) {
  const refs = useRef<Partial<Record<EventTab, HTMLButtonElement | null>>>({})
  const onKeyDown = (e: React.KeyboardEvent) => {
    const next = nextTabByKey(value, e.key)
    if (!next) return
    e.preventDefault()
    onChange(next)
    refs.current[next]?.focus()
  }
  return (
    <div role="tablist" aria-label="이벤트 출처" onKeyDown={onKeyDown} className="flex gap-1 border-b border-line px-4 pt-3">
      {EVENT_TABS.map((t) => {
        const on = t === value
        const c = counts[t]
        return (
          <button
            key={t}
            ref={(el) => {
              refs.current[t] = el
            }}
            id={tabId(base, t)}
            type="button"
            role="tab"
            aria-selected={on}
            aria-controls={panelId(base)}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(t)}
            // 개수가 바뀌어도 폭이 흔들리지 않게 탭마다 같은 최소 폭을 주고, 숫자는 같은 너비로 그린다
            className={cx(
              '-mb-px inline-flex h-9 min-w-[5.75rem] flex-1 items-center justify-center gap-1.5 whitespace-nowrap border-b-2 px-2 text-[13px] font-semibold transition-colors',
              on ? 'border-brand text-brand' : 'border-transparent text-text-muted hover:text-text',
            )}
          >
            {EVENT_TAB_LABEL[t]}
            <span className="tnum font-mono text-[12px]">{c.total}</span>
            {/* 미확인이 없을 때도 자리는 남겨 두어 배지가 생기고 사라져도 폭이 그대로다 */}
            <span
              className={cx(
                'tnum inline-flex min-w-5 justify-center rounded-full bg-caution/15 px-1 font-mono text-[11px] text-caution',
                c.open === 0 && 'invisible',
              )}
              aria-hidden={c.open === 0 || undefined}
            >
              {c.open}
              <span className="sr-only"> 건 미확인</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
