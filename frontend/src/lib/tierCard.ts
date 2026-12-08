// 과제 화면 '내 티어' 카드 계산(순수 함수). 화면은 이 결과만 그린다.
// 티어는 점수 구간이 아니라 시즌 참가자 사이의 순위 비율로 정해져서, 다음 티어까지 남은 점수는
// 서버가 경계 점수를 보내 줘야 알 수 있다(지금 API 에는 없다). 그래서 위치(상위 %)와 배치 진행만 그린다.
import type { RankingMe, TierName } from '../api'

const DAY_MS = 24 * 60 * 60 * 1000

/** 이번 시즌 남은 날. endsAt 은 다음 시즌 시작 시각이라 그 직전까지가 시즌이다. 마지막 날(24시간 안)은 1, 끝났으면 0 */
export function seasonDaysLeft(endsAt: string, now: number): { days: number; lastDay: boolean; ended: boolean } {
  const left = new Date(endsAt).getTime() - now
  if (!Number.isFinite(left) || left <= 0) return { days: 0, lastDay: false, ended: true }
  return { days: Math.ceil(left / DAY_MS), lastDay: left <= DAY_MS, ended: false }
}

/** 상위 % 를 막대 채움(0~100)으로. 상위 12.5% 면 87.5 */
export function positionFill(topPercent: number | null): number {
  if (topPercent == null || !Number.isFinite(topPercent)) return 0
  return Math.min(100, Math.max(0, Math.round((100 - topPercent) * 10) / 10))
}

export type TierCardState =
  | { kind: 'none' }
  | { kind: 'placement'; done: number; needed: number; fill: number; mmr: number }
  | { kind: 'ranked'; tier: TierName; mmr: number; topPercent: number | null; fill: number; top: boolean; inactive: boolean }

export function tierCardState(me: RankingMe | null): TierCardState {
  if (!me || me.mmr == null) return { kind: 'none' }
  const needed = Math.max(1, me.placementNeeded)
  if (me.ratedCount < me.placementNeeded || !me.tier) {
    const done = Math.min(me.ratedCount, needed)
    return { kind: 'placement', done, needed, fill: Math.round((done / needed) * 100), mmr: me.mmr }
  }
  return {
    kind: 'ranked',
    tier: me.tier,
    mmr: me.mmr,
    topPercent: me.topPercent,
    fill: positionFill(me.topPercent),
    top: me.tier === 'CHALLENGER',
    inactive: me.status === 'INACTIVE',
  }
}
