// 채점 리포트의 코칭(자가진단)·평가(실전) 응답을 화면 모델로 바꾸는 순수 함수. 화면은 이 결과만 그린다.
// 응답의 칸은 서버가 늦게 배포되면 없을 수 있어서, 없거나 모양이 다른 칸은 버리고 있는 것만 돌려준다.
import type { Coaching, CoachingTask, Evaluation, TierName } from '../api.ts'
import { STATS, type StatKey } from './stats.ts'

const STAT_ORDER = STATS.map((s) => s.key as string)

export function statName(key: string): string {
  return STATS.find((s) => s.key === key)?.name ?? key
}

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const textList = (v: unknown, limit: number): string[] => (Array.isArray(v) ? v.map(text).filter(Boolean).slice(0, limit) : [])

/** 낮은 티어에서 높은 티어 순서 */
export const TIER_ORDER: TierName[] = ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'DIAMOND', 'MASTER', 'CHALLENGER']

// 자가진단 코칭

export type GrowCard = { key: string; name: string; reason: string; practice: string[]; tasks: CoachingTask[] }

/** "다음에 기를 역량" 카드. 이유가 없는 칸은 버리고, 같은 역량은 한 번만, 최대 2개. 연습 방법은 3개까지, 추천 과제는 2개까지 */
export function growCards(c: Coaching | null | undefined): GrowCard[] {
  if (!c || !Array.isArray(c.grow)) return []
  const seen = new Set<string>()
  const out: GrowCard[] = []
  for (const g of c.grow) {
    const key = text(g?.competency)
    const reason = text(g?.reason)
    if (!key || !reason || seen.has(key)) continue
    seen.add(key)
    const tasks = (Array.isArray(g.tasks) ? g.tasks : []).filter((t) => text(t?.code) && text(t?.title)).slice(0, 2)
    out.push({ key, name: statName(key), reason, practice: textList(g.practice, 3), tasks })
    if (out.length === 2) break
  }
  return out
}

export type FeedbackRow = { key: string; name: string; did: string; why: string; next: string }

/** 역량별 피드백 세 줄. 세 줄이 다 있는 역량만, 역량 표 순서로 */
export function feedbackByKey(c: Coaching | null | undefined): Map<string, FeedbackRow> {
  const map = new Map<string, FeedbackRow>()
  if (!c || !Array.isArray(c.items)) return map
  for (const it of c.items) {
    const key = text(it?.competency)
    const did = text(it?.did)
    const why = text(it?.why)
    const next = text(it?.next)
    if (!key || !did || !why || !next || map.has(key)) continue
    map.set(key, { key, name: statName(key), did, why, next })
  }
  return map
}

export type RatingChange = {
  before: number
  after: number
  delta: number
  up: boolean
  tier: TierName | null
  tierBefore: TierName | null
  /** 티어가 올랐다(축하 모션 대상). 처음 티어를 받은 것도 오른 것으로 본다 */
  tierUp: boolean
  tierChanged: boolean
}

export function ratingChange(c: Coaching | null | undefined): RatingChange | null {
  const r = c?.rating
  if (!r || !Number.isFinite(r.before) || !Number.isFinite(r.after)) return null
  const rank = (t: TierName | null | undefined) => (t ? TIER_ORDER.indexOf(t) : -1)
  const tier = r.tier ?? null
  const tierBefore = r.tierBefore ?? null
  return {
    before: r.before,
    after: r.after,
    delta: r.after - r.before,
    up: r.after >= r.before,
    tier,
    tierBefore,
    tierUp: rank(tier) > rank(tierBefore),
    tierChanged: tier !== tierBefore,
  }
}

export type HistoryChange = {
  key: string
  name: string
  /** 지난 응시 점수(오래된 순)와 이번 점수. 선 그래프용 */
  points: number[]
  current: number
  /** 직전 응시 대비 변화. 지난 기록이 없으면 null */
  delta: number | null
}

/**
 * 지난 응시와 비교. current 는 이번 리포트의 역량별 점수. 지난 기록은 finishedAt 오래된 순으로 정렬한다.
 * currentAttemptId 를 주면 이번 응시 자신은 지난 기록에서 뺀다(서버가 이미 빼지만, 섞여 오면 자기 자신과 비교해 늘 "그대로"가 된다)
 */
export function historyChanges(
  c: Coaching | null | undefined,
  current: Record<string, number>,
  currentAttemptId?: string | number | null,
): HistoryChange[] {
  const self = currentAttemptId == null ? null : String(currentAttemptId)
  const past = (Array.isArray(c?.history) ? c!.history! : [])
    .filter((h) => h && h.scores && typeof h.scores === 'object')
    .filter((h) => self == null || String(h.attemptId) !== self)
    .slice()
    .sort((a, b) => Date.parse(a.finishedAt) - Date.parse(b.finishedAt))
  if (past.length === 0) return []
  const rows: HistoryChange[] = []
  for (const key of STAT_ORDER) {
    const now = current[key]
    if (typeof now !== 'number') continue
    const before = past.map((h) => h.scores[key]).filter((n): n is number => typeof n === 'number')
    if (before.length === 0) continue
    rows.push({ key, name: statName(key), points: [...before, now], current: now, delta: now - before[before.length - 1] })
  }
  return rows
}

/** 변화 문구. 0 이면 "그대로" */
export function deltaText(delta: number | null): string {
  if (delta == null) return ''
  if (delta === 0) return '그대로'
  return delta > 0 ? `+${delta}` : `${delta}`
}

// 실전 평가

/** "N명 중 M위, 상위 P%". 순위나 인원이 없으면 null(칸을 숨긴다). 상위 비율은 순위와 인원에서 올림해 계산한다 */
export function positionText(e: Pick<Evaluation, 'rank' | 'of'> | null | undefined): string | null {
  const rank = e?.rank
  const of = e?.of
  if (!Number.isFinite(rank) || !Number.isFinite(of) || !rank || !of || rank < 1 || of < 1 || rank > of) return null
  const top = Math.max(1, Math.ceil((rank / of) * 100))
  return of === 1 ? `1명 중 1위` : `${of}명 중 ${rank}위, 상위 ${top}%`
}

export type EvalRow = {
  key: string
  name: string
  score: number
  max: number
  ratio: number
  split: boolean
  evidence: { turn: number; quote: string }[]
  focus: boolean
}

/** 일치 판정: 엇갈림(SPLIT)만 표시한다. 모르는 값이나 없는 값은 일치로 본다 */
export function isSplit(agreement: string | null | undefined): boolean {
  return agreement === 'SPLIT'
}

/** 역량 표 행. 역량 표 순서로, 중점 역량에 표시를 단다. 근거는 턴 번호가 있는 것만 */
export function evalRows(e: Evaluation | null | undefined): EvalRow[] {
  if (!e || !Array.isArray(e.items)) return []
  const focus = new Set(e.focus?.competencies ?? [])
  const rows = e.items
    .filter((it) => it && text(it.competency) && Number.isFinite(it.score) && Number.isFinite(it.max) && it.max > 0)
    .map((it) => ({
      key: it.competency,
      name: statName(it.competency),
      score: it.score,
      max: it.max,
      ratio: Math.max(0, Math.min(1, it.score / it.max)),
      split: isSplit(it.agreement),
      evidence: (Array.isArray(it.evidence) ? it.evidence : []).filter((v) => Number.isInteger(v?.turn) && text(v?.quote)),
      focus: focus.has(it.competency),
    }))
  const rank = (k: string) => {
    const i = STAT_ORDER.indexOf(k)
    return i < 0 ? STAT_ORDER.length : i
  }
  return rows.sort((a, b) => rank(a.key) - rank(b.key))
}

/** 근거 인용을 한 줄로 줄인다 */
export function clip(s: string, n = 90): string {
  const t = s.replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n - 1)}…` : t
}

export type FocusView = { label: string; rows: { key: string; name: string; score: number | null }[] }

export function focusView(e: Evaluation | null | undefined): FocusView | null {
  const f = e?.focus
  if (!f || !text(f.label) || !Array.isArray(f.competencies) || f.competencies.length === 0) return null
  const scores = e?.focusScores ?? {}
  return {
    label: f.label,
    rows: f.competencies.map((k) => ({ key: k, name: statName(k), score: typeof scores[k] === 'number' ? scores[k] : null })),
  }
}

/** 강점과 위험은 한 줄씩만 */
export function firstLine(list: string[] | null | undefined): string | null {
  const v = Array.isArray(list) ? list.map(text).find(Boolean) : ''
  return v || null
}

/** 감독 이벤트 요약. 개수가 많은 순, 같으면 이름순. label 은 화면이 이벤트 유형 이름을 넣어 준다 */
export function proctorRows(
  e: Evaluation | null | undefined,
  label: (type: string) => string,
): { type: string; label: string; count: number }[] {
  const by = e?.proctor?.byType
  if (!by) return []
  return Object.entries(by)
    .filter(([, n]) => Number.isFinite(n) && n > 0)
    .map(([type, count]) => ({ type, label: label(type), count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'ko'))
}

const minutesOf = (sec: number) => Math.round(sec / 60)

export type TimeUsage = { used: string; limit: string | null; ratio: number | null; over: boolean; autoSubmitted: boolean }

/** 시간 사용. 쓴 시간이 없으면 null. 제한이 없으면 limit 은 null */
export function timeUsage(e: Evaluation | null | undefined): TimeUsage | null {
  const used = e?.timeUsedSec
  if (used == null || !Number.isFinite(used) || used < 0) return null
  const limit = e?.timeLimitSec != null && Number.isFinite(e.timeLimitSec) && e.timeLimitSec > 0 ? e.timeLimitSec : null
  return {
    used: `${minutesOf(used)}분`,
    limit: limit ? `${minutesOf(limit)}분` : null,
    ratio: limit ? Math.min(1, used / limit) : null,
    over: limit != null && used > limit,
    autoSubmitted: e?.autoSubmitted === true,
  }
}

// 응시자 요약

export type StrengthRow = { key: string; name: string; strength: string }

/** 실전 응시자에게 보여 줄 역량별 강점 한 줄. 점수·순위는 받지 않는다. 비면 빈 배열 */
export function strengthRows(summary: { competency: string; strength: string }[] | null | undefined): StrengthRow[] {
  if (!Array.isArray(summary)) return []
  return summary
    .filter((s) => text(s?.competency) && text(s?.strength))
    .map((s) => ({ key: s.competency, name: statName(s.competency), strength: text(s.strength) }))
    .sort((a, b) => {
      const ra = STAT_ORDER.indexOf(a.key)
      const rb = STAT_ORDER.indexOf(b.key)
      return (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb)
    })
}

export type { StatKey }
