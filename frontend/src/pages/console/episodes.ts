// 감독 콘솔의 판단 단위·봐야 할 순서·알림 정책 (화면 코드와 분리해 테스트한다).
// 이벤트 한 건씩이 아니라, 가까이 이어진 이벤트(카메라·브라우저 함께)를 한 "구간"으로 보고 한 번에 판단한다.
import type { EventType, ProctorEventView } from '../../consoleApi'

/** 앞 이벤트가 끝나고 이 시간 안에 다음 이벤트가 시작하면 같은 구간 */
export const EPISODE_GAP_MS = 5_000
/** 이보다 길게 이어진 카메라 이벤트는 알림 대상 */
export const LONG_EVENT_MS = 30_000
/** 이 시간 안에 끝난(또는 이어지는) 카메라 이벤트가 있으면 "지금 일어나는 중"으로 맨 위에 둔다 */
export const RECENT_MS = 15_000
/** 시험 뒤 일괄 '문제 없음' 처리 대상: 알림 대상이 아니고 카메라 이벤트가 모두 이보다 짧은 구간 */
export const SHORT_EPISODE_MS = 8_000

/** 하나만 있어도 알림을 울리는 유형 (다른 사람·기기·자료) */
const SEVERE: ReadonlySet<EventType> = new Set<EventType>(['MULTI_FACE', 'PHONE', 'EXTRA_SCREEN', 'TABLET', 'BOOK', 'NOTE', 'SMARTWATCH'])

type Ev = Pick<ProctorEventView, 'id' | 'participantId' | 'type' | 'source' | 'startedAt' | 'durationMs' | 'review'>

export type Episode<E extends Ev = ProctorEventView> = {
  /** 구간의 첫 이벤트 id (판단·포커스 열쇠) */
  key: number
  participantId: number
  /** 시간순 */
  events: E[]
  /** 판단 대상(카메라) 이벤트 */
  camera: E[]
  startedAt: number
  endedAt: number
  /** 아직 판단하지 않은 카메라 이벤트 수 */
  open: number
  alerting: boolean
}

const isCam = (e: Pick<Ev, 'source'>) => e.source === 'PC_CAM' || e.source === 'PHONE_CAM'
const startOf = (e: Ev) => Date.parse(e.startedAt)
const endOf = (e: Ev) => startOf(e) + e.durationMs

/** 알림 정책: 심각 유형, 카메라+브라우저가 겹침, 30초 넘게 이어진 카메라 이벤트 */
export function shouldAlert(events: readonly Ev[]): boolean {
  const cams = events.filter(isCam)
  if (!cams.length) return false
  return cams.some((e) => SEVERE.has(e.type) || e.durationMs >= LONG_EVENT_MS) || events.some((e) => e.source === 'BROWSER')
}

/** 응시자별로 가까이 이어진 이벤트를 묶는다. 결과는 응시자·시작 시각 순 */
export function episodesOf<E extends Ev>(events: readonly E[]): Episode<E>[] {
  const sorted = [...events].sort((a, b) => a.participantId - b.participantId || startOf(a) - startOf(b) || a.id - b.id)
  const out: Episode<E>[] = []
  let cur: E[] = []
  let curEnd = -Infinity
  const flush = () => {
    if (!cur.length) return
    const camera = cur.filter(isCam)
    out.push({
      key: cur[0].id,
      participantId: cur[0].participantId,
      events: cur,
      camera,
      startedAt: startOf(cur[0]),
      endedAt: curEnd,
      open: camera.filter((e) => !e.review).length,
      alerting: shouldAlert(cur),
    })
  }
  for (const e of sorted) {
    if (cur.length && (e.participantId !== cur[0].participantId || startOf(e) > curEnd + EPISODE_GAP_MS)) {
      flush()
      cur = []
      curEnd = -Infinity
    }
    cur.push(e)
    curEnd = Math.max(curEnd, endOf(e))
  }
  flush()
  return out
}

/** 시험 뒤 한 번에 '문제 없음'으로 넘겨도 되는 짧은 구간: 미판단 카메라 이벤트가 있고, 알림 대상이 아니며, 카메라 이벤트가 모두 짧다 */
export const isShortEpisode = (ep: Episode<Ev>) => ep.open > 0 && !ep.alerting && ep.camera.every((e) => e.durationMs < SHORT_EPISODE_MS)

export type RiskRow = {
  participantId: number
  /** 최근 RECENT_MS 안에 카메라 이벤트가 있었다 */
  recent: boolean
  /** 판단 대기 구간 수 */
  pending: number
  /** 판단 대기 중인 알림 구간이 있다 */
  alerting: boolean
  lastAt: number
}

/** 응시자별 위험 요약 */
export function riskOf(participantId: number, episodes: readonly Episode<Ev>[], now: number): RiskRow {
  const mine = episodes.filter((ep) => ep.participantId === participantId)
  const pending = mine.filter((ep) => ep.open > 0)
  return {
    participantId,
    recent: mine.some((ep) => ep.camera.some((e) => endOf(e) >= now - RECENT_MS)),
    pending: pending.length,
    alerting: pending.some((ep) => ep.alerting),
    lastAt: mine.length ? Math.max(...mine.map((ep) => ep.endedAt)) : -1,
  }
}

/** 봐야 할 순서: 지금 일어나는 중 → 판단 대기 알림 있음 → 판단 대기 많은 순 → 최근 순. 같으면 원래 순서 */
export function compareRisk(a: RiskRow, b: RiskRow): number {
  return Number(b.recent) - Number(a.recent) || Number(b.alerting) - Number(a.alerting) || b.pending - a.pending || b.lastAt - a.lastAt
}
