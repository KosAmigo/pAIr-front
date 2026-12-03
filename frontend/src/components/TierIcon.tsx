import { useId } from 'react'
import type { TierName } from '../api'
import { TIERS } from '../data/ranking'
import { useShouldAnimate } from '../lib/motion'
import {
  ACCENT, PALETTES, SPARKLES, TIER_ORDER, UNRANKED, facetPath, gemOf, starPath,
  tierGlint, tierIconAnimates, tierIconDetail, type Palette,
} from '../lib/tierGem'

type Props = {
  /** null 이면 티어 없음(배치 전) 회색 원석 */
  tier: TierName | null
  size?: number
  /** 위 티어의 빛줄기·반짝임. 목록처럼 많이 나오는 곳에서는 끈다(기본 꺼짐) */
  animated?: boolean
  /** 옆에 티어 이름 글자가 이미 있으면 true. 스크린 리더에 두 번 읽히지 않게 숨긴다 */
  decorative?: boolean
}

const SWEEP_DELAY: Partial<Record<TierName, number>> = { DIAMOND: 0.4, MASTER: 1.6, CHALLENGER: 2.6 }

/** 시즌 티어 보석. 아래 티어는 거친 원석, 위로 갈수록 다듬어진 보석이고 크기가 작으면 잔면을 줄여 그린다 */
export function TierIcon({ tier, size = 24, animated = false, decorative = false }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const allowMotion = useShouldAnimate()
  const detail = tierIconDetail(size)
  const min = detail === 'min'
  const pal: Palette = tier ? PALETTES[tier] : UNRANKED
  const gem = gemOf(tier ?? 'BRONZE')
  const anim = tierIconAnimates(tier, size, animated, allowMotion)
  const glint = !min ? tierGlint(tier) : null
  const rank = tier ? TIER_ORDER.indexOf(tier) : -1
  const id = (n: string) => `${uid}${n}`
  const ref = (n: string) => `url(#${uid}${n})`
  const name = tier ? `${TIERS[tier].label} 티어` : '티어 없음'

  const shapes = gem.kind === 'smooth'
    ? [gem.path]
    : gem.facets.map((f) => facetPath(f.pts))

  return (
    <svg
      width={size} height={size} viewBox="0 0 64 64" className="shrink-0"
      role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : name} aria-hidden={decorative || undefined}
      focusable="false"
    >
      <defs>
        <radialGradient id={id('glow')} cx="50%" cy="50%" r="50%">
          <stop offset="0.4" stopColor={pal.glow} stopOpacity={0.2 + rank * 0.05} />
          <stop offset="1" stopColor={pal.glow} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('sheen')} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.32" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.2" />
        </linearGradient>
        {gem.kind === 'smooth' && (
          <radialGradient id={id('stone')} gradientUnits="userSpaceOnUse" cx="26" cy="24" r="40">
            <stop offset="0" stopColor={pal.hi} />
            <stop offset="0.35" stopColor={pal.lite} />
            <stop offset="0.72" stopColor={pal.base} />
            <stop offset="1" stopColor={pal.dark} />
          </radialGradient>
        )}
        {tier === 'MASTER' && (
          <radialGradient id={id('core')} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#fff" />
            <stop offset="0.45" stopColor={pal.hi} stopOpacity="0.95" />
            <stop offset="1" stopColor={pal.lite} stopOpacity="0" />
          </radialGradient>
        )}
        {anim.sweep && (
          <linearGradient id={id('beam')} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.85" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        )}
        <clipPath id={id('clip')}>
          {shapes.map((d, i) => <path key={i} d={d} />)}
        </clipPath>
      </defs>

      {!min && tier && <circle cx="32" cy="32" r="31" fill={ref('glow')} />}

      {/* 윤곽: 면 전체를 어두운 색으로 한 번 깔고 굵은 선으로 바깥을 두른다 */}
      <g fill={pal.deep} stroke={pal.deep} strokeWidth={min ? 5 : 3.4} strokeLinejoin="round">
        {shapes.map((d, i) => <path key={i} d={d} />)}
      </g>

      {gem.kind === 'smooth' ? (
        <>
          <path d={gem.path} fill={ref('stone')} />
          <ellipse cx="25" cy="25" rx="8" ry="4" fill="#fff" opacity="0.6" transform="rotate(-28 25 25)" />
        </>
      ) : (
        gem.facets.map((f, i) => {
          const p = f.accent ? ACCENT : pal
          const color = p[min && f.fine ? 'base' : f.shade]
          return (
            <path
              key={i} d={shapes[i]} fill={color} strokeLinejoin="round"
              stroke={min ? color : pal.deep} strokeOpacity={min ? 1 : 0.38} strokeWidth={min ? 0.6 : 0.8}
            />
          )
        })
      )}

      {!min && <g clipPath={`url(#${id('clip')})`}><rect width="64" height="64" fill={ref('sheen')} /></g>}

      {tier === 'MASTER' && !min && (
        <>
          <circle cx="32" cy="32" r="11" fill={ref('core')} />
          <ellipse cx="32" cy="33" rx="29" ry="9" transform="rotate(-24 32 33)" fill="none" stroke={pal.hi} strokeOpacity="0.85" strokeWidth="1.6" strokeDasharray="52 14" strokeLinecap="round" />
        </>
      )}
      {tier === 'MASTER' && min && <circle cx="32" cy="32" r="7" fill={pal.hi} />}

      {glint && <path d={starPath(glint.at[0], glint.at[1], glint.r)} fill="#fff" opacity="0.95" />}

      {anim.sweep && tier && (
        <g clipPath={`url(#${id('clip')})`}>
          <g className="tier-sweep" style={{ animationDelay: `${SWEEP_DELAY[tier] ?? 0}s` }}>
            <rect x="0" y="-4" width="13" height="72" fill={ref('beam')} transform="skewX(-20)" />
          </g>
        </g>
      )}

      {anim.sparkles && SPARKLES.map((s, i) => (
        <g key={i} className="tier-twinkle" style={{ animationDelay: `${s.delay}s` }}>
          <path d={starPath(s.at[0], s.at[1], s.r)} fill="#fff" />
        </g>
      ))}
    </svg>
  )
}
