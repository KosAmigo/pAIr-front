import { PillTabs } from '../ConsoleHero'
import { cx } from '../../../components/cx'
import type { ListTab } from '../../../data/taskGenJobs'

export const LIST_TAB_ID: Record<ListTab, string> = { active: 'gen-list-tab-active', done: 'gen-list-tab-done' }
export const LIST_PANEL_ID = 'gen-list-panel'

/** 진행 중 / 완료됨 전환. 회차 페이지(ConsoleSessions)와 같은 PillTabs를 쓴다: 이름 + 개수만 보인다 */
export function GenListTabs({
  value,
  onChange,
  active,
  done,
  unreadDone,
}: {
  value: ListTab
  onChange: (t: ListTab) => void
  active: number
  done: number
  unreadDone: boolean
}) {
  return (
    <PillTabs<ListTab>
      id="gen-list-tabs"
      label="작업 목록"
      listTestId="gen-summary"
      panelId={LIST_PANEL_ID}
      value={value}
      onChange={onChange}
      tabs={[
        {
          value: 'active',
          tabId: LIST_TAB_ID.active,
          testId: 'gen-active-tab',
          label: (
            <>
              진행 중<span className="tnum font-mono text-[13px] opacity-80">{active}</span>
            </>
          ),
        },
        {
          value: 'done',
          tabId: LIST_TAB_ID.done,
          testId: 'gen-ended-head',
          label: (
            <>
              완료됨
              <span data-testid="gen-ended-count" className="tnum font-mono text-[13px] opacity-80">
                {done}
              </span>
              {unreadDone && (
                <span
                  data-testid="gen-done-dot"
                  className={cx('size-2.5 rounded-full', value === 'done' ? 'bg-white' : 'bg-brand-gradient')}
                >
                  <span className="sr-only">안 본 작업 있음</span>
                </span>
              )}
            </>
          ),
        },
      ]}
    />
  )
}
