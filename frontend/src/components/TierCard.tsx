import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Award, CalendarClock, Loader2 } from 'lucide-react'
import { TierIcon } from './TierIcon'
import { motion } from 'motion/react'
import { StageSection } from './fx'
import { CountUp } from './fx/CountUp'
import { rankingQuery, TIERS } from '../data/ranking'
import { duration, easing, useShouldAnimate } from '../lib/motion'
import { seasonDaysLeft, tierCardState } from '../lib/tierCard'

/** 채워지는 막대. 폭이 아니라 scaleX 로 움직이고, 모션 줄이기면 바로 채운다 */
function Bar({ fill, color, label }: { fill: number; color: string; label: string }) {
  const run = useShouldAnimate()
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(fill)}
      className="h-2.5 w-full overflow-hidden rounded-full bg-stage-panel"
    >
      <motion.div
        className="h-full w-full origin-left rounded-full"
        style={{ background: `linear-gradient(90deg, ${color}99, ${color})`, boxShadow: `0 0 14px ${color}66` }}
        initial={{ scaleX: run ? 0 : fill / 100 }}
        animate={{ scaleX: fill / 100 }}
        transition={run ? { duration: duration.crawl, ease: easing.expo, delay: 0.15 } : { duration: 0 }}
      />
    </div>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <StageSection aria-label="내 티어" className="h-full">
      <div className="flex h-full flex-col justify-between gap-4 p-6">{children}</div>
    </StageSection>
  )
}

/** 과제 화면 오른쪽 '내 티어' 카드. 랭킹 화면과 같은 데이터(GET /api/rankings 첫 쪽)를 쓴다 */
export function TierCard() {
  const q = useQuery(rankingQuery(0))
  const [now] = useState(() => Date.now())
  // 못 받았거나 모양이 다르면(옛 서버 등) 카드만 뺀다. 추천 카드는 그대로 나온다
  if (q.isError || (q.data && !q.data.season)) return null
  if (!q.data) {
    return (
      <Shell>
        <p className="flex items-center gap-2 text-[14px] text-stage-muted">
          <Loader2 size={16} className="animate-spin" aria-hidden /> 티어 불러오는 중
        </p>
      </Shell>
    )
  }
  const state = tierCardState(q.data.me)
  const left = seasonDaysLeft(q.data.season.endsAt, now)
  const head = (
    <div className="flex items-center justify-between gap-3">
      <span className="inline-flex items-center gap-2 font-mono text-[12px] font-semibold tracking-[0.12em] text-stage-brand">
        <Award size={14} aria-hidden /> MY TIER
      </span>
      <Link
        to="/ranking"
        className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[14px] font-semibold text-stage-text transition-colors hover:bg-stage-panel"
      >
        랭킹 보기
      </Link>
    </div>
  )
  const season = (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-mono text-[13px] text-stage-muted">
      <CalendarClock size={14} aria-hidden />
      {left.ended ? '시즌 정리 중' : left.lastDay ? '오늘이 시즌 마지막 날' : `시즌 종료까지 ${left.days}일`}
    </span>
  )

  if (state.kind === 'none') {
    return (
      <Shell>
        {head}
        <div className="flex items-center gap-4">
          <TierIcon tier={null} size={72} decorative />
          <div className="flex min-w-0 flex-col gap-1.5">
            <p className="text-[20px] leading-7 font-extrabold tracking-[-0.02em] text-stage-text">첫 과제를 풀면 티어가 정해져요</p>
            <p className="text-[14px] text-stage-muted">채점이 끝나면 MMR이 생기고, 몇 개를 더 풀면 배치가 끝나 티어를 받아요.</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-[13px] text-stage-muted">배치 0/{q.data.me?.placementNeeded ?? 5}</span>
          {season}
        </div>
      </Shell>
    )
  }

  if (state.kind === 'placement') {
    return (
      <Shell>
        {head}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-4">
            <TierIcon tier={null} size={72} decorative />
            <div className="min-w-0">
              <p className="text-[24px] leading-8 font-extrabold tracking-[-0.02em] text-stage-text">배치 중</p>
              <p className="tnum font-mono text-[14px] text-stage-muted">MMR {state.mmr.toLocaleString('ko-KR')}</p>
            </div>
          </div>
          <Bar fill={state.fill} color="#7c5cff" label="배치 진행" />
          <p className="text-[14px] text-stage-muted">
            <span className="tnum font-mono font-semibold text-stage-text">
              {state.done}/{state.needed}
            </span>{' '}
            완료. {state.needed - state.done}개 더 풀면 티어가 정해져요.
          </p>
        </div>
        <div className="flex justify-end">{season}</div>
      </Shell>
    )
  }

  const t = TIERS[state.tier]
  return (
    <Shell>
      {head}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-4">
          <TierIcon tier={state.tier} size={96} animated decorative />
          <div className="min-w-0">
            <p className="text-[28px] leading-9 font-extrabold tracking-[-0.02em] text-stage-text">{t.label}</p>
            <p className="tnum font-mono text-[14px] text-stage-muted">
              MMR <CountUp value={state.mmr} grouping className="font-bold text-stage-text" />
            </p>
          </div>
        </div>
        <Bar fill={state.fill} color={t.color} label="시즌 순위 위치" />
        <p className="text-[14px] text-stage-muted">
          {state.top ? (
            '최고 티어예요'
          ) : state.topPercent != null ? (
            <>
              지금 상위 <span className="tnum font-mono font-semibold text-stage-text">{state.topPercent}%</span>
            </>
          ) : (
            '상위 비율 계산 중'
          )}
          {state.inactive && ' (이번 시즌 응시가 없어 참고값)'}
        </p>
      </div>
      <div className="flex justify-end">{season}</div>
    </Shell>
  )
}
