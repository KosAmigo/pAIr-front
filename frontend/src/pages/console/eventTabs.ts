// 감독 패널의 출처별 탭: 어떤 이벤트가 어느 탭에 들어가는지, 탭별 개수·미확인 수를 정하는 순수 로직 (화면 코드와 분리해 테스트한다)
import type { EventReview, EventSource } from '../../consoleApi'

export type EventTab = 'all' | 'browser' | 'webcam' | 'phone'

export const EVENT_TABS: readonly EventTab[] = ['all', 'browser', 'webcam', 'phone']

export const EVENT_TAB_LABEL: Record<EventTab, string> = { all: '전체', browser: '브라우저', webcam: '웹캠', phone: '휴대폰 캠' }

type TabEvent = { source: EventSource; review: EventReview | null }

/**
 * 이벤트가 속한 출처 탭. 'all' 은 어느 출처 탭에도 속하지 않는다는 뜻이다.
 * 화면 공유(SCREEN)·서버(SERVER, 예: 감독 중단) 이벤트는 출처 탭이 없어 '전체'에서만 보인다.
 * 탭을 늘려 폭이 바뀌게 하지 않고, 시간순 흐름 안에서 함께 읽히게 하려는 선택이다.
 */
export function tabOfEvent(e: Pick<TabEvent, 'source'>): EventTab {
  switch (e.source) {
    case 'BROWSER':
      return 'browser'
    case 'PC_CAM':
      return 'webcam'
    case 'PHONE_CAM':
      return 'phone'
    default:
      return 'all'
  }
}

/** 탭에 보일 이벤트. '전체'는 모두, 나머지는 그 출처만 */
export const inTab = (e: Pick<TabEvent, 'source'>, tab: EventTab) => tab === 'all' || tabOfEvent(e) === tab

/** 판정 대기(미확인): 카메라 이벤트 중 아직 판정하지 않은 것. 브라우저 이벤트는 이력만 보여 주고 판정하지 않는다 */
export const isOpenEvent = (e: TabEvent) => (e.source === 'PC_CAM' || e.source === 'PHONE_CAM') && !e.review

export type TabCount = { total: number; open: number }

/** 탭별 이벤트 수와 미확인 수 */
export function countByTab(events: readonly TabEvent[]): Record<EventTab, TabCount> {
  const out: Record<EventTab, TabCount> = {
    all: { total: 0, open: 0 },
    browser: { total: 0, open: 0 },
    webcam: { total: 0, open: 0 },
    phone: { total: 0, open: 0 },
  }
  for (const e of events) {
    const open = isOpenEvent(e) ? 1 : 0
    out.all.total += 1
    out.all.open += open
    const tab = tabOfEvent(e)
    if (tab !== 'all') {
      out[tab].total += 1
      out[tab].open += open
    }
  }
  return out
}

/** 탭 키보드 이동: 좌우는 처음·끝에서 순환하고 Home·End 는 양 끝으로 간다. 그 밖의 키는 null */
export function nextTabByKey(current: EventTab, key: string): EventTab | null {
  const i = EVENT_TABS.indexOf(current)
  const last = EVENT_TABS.length - 1
  if (key === 'ArrowRight') return EVENT_TABS[i === last ? 0 : i + 1] ?? null
  if (key === 'ArrowLeft') return EVENT_TABS[i === 0 ? last : i - 1] ?? null
  if (key === 'Home') return EVENT_TABS[0] ?? null
  if (key === 'End') return EVENT_TABS[last] ?? null
  return null
}
