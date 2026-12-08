import { useId } from 'react'
import type { TierName } from '../api'
import { TIERS } from '../data/ranking'
import { useShouldAnimate } from '../lib/motion'
import { TierCrown } from './TierCrown'
import {
  PALETTES,
  SHADES,
  SPARKLES,
  UNRANKED,
  facetPath,
  gemOf,
  rayPath,
  starPath,
  tierIconAnimates,
  tierIconDetail,
  tierLook,
  type Palette,
  type Pt,
  type Shade,
} from '../lib/tierGem'

type Props = {
  /** null 이면 티어 없음(배치 전) 회색 원석 */
  tier: TierName | null
  size?: number
  /** 위 티어의 빛줄기, 반짝임, 빛 숨쉬기. 목록처럼 많이 나오는 곳에서는 끈다(기본 꺼짐) */
  animated?: boolean
  /** 옆에 티어 이름 글자가 이미 있으면 true. 스크린 리더에 두 번 읽히지 않게 숨긴다 */
  decorative?: boolean
}

const line = (pts: readonly Pt[]) => `M${pts.map((p) => `${p[0]} ${p[1]}`).join('L')}`

/** 시즌 티어 아이콘. 브론즈~마스터는 같은 입체 보석(색, 면 수, 빛만 다름), 챌린저는 크리스탈 왕관. 작으면 잔디테일을 뺀다 */
export function TierIcon({ tier, size = 24, animated = false, decorative = false }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const allowMotion = useShouldAnimate()
  const detail = tierIconDetail(size)
  const min = detail === 'min'
  const full = detail === 'full'
  const anim = tierIconAnimates(tier, size, animated, allowMotion)
  const name = tier ? `${TIERS[tier].label} 티어` : '티어 없음'

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className="shrink-0"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : name}
      aria-hidden={decorative || undefined}
      focusable="false"
    >
      {tier === 'CHALLENGER' ? (
        <TierCrown uid={uid} min={min} sweep={anim.sweep} sparkles={anim.sparkles} pulse={anim.pulse} />
      ) : (
        <GemArt uid={uid} tier={tier} min={min} full={full} anim={anim} />
      )}
    </svg>
  )
}

type GemProps = {
  uid: string
  tier: Exclude<TierName, 'CHALLENGER'> | null
  min: boolean
  full: boolean
  anim: { sweep: boolean; sparkles: boolean; pulse: boolean }
}

function GemArt({ uid, tier, min, full, anim }: GemProps) {
  const pal: Palette = tier ? PALETTES[tier] : UNRANKED
  const look = tierLook(tier)
  const gem = gemOf(tier)
  const id = (n: string) => `${uid}${n}`
  const ref = (n: string) => `url(#${uid}${n})`
  const glassy = look.glass > 0
  const glow = min ? 0 : look.glow
  // 작은 크기에서는 한 단계 밝은 단색으로 칠해 어두운 면이 윤곽과 뭉치지 않게 한다
  const fillOf = (s: Shade) => (min ? pal[SHADES[Math.max(0, SHADES.indexOf(s) - 1)]] : ref(`f${s}`))
  const shapes = gem.facets.map((f) => facetPath(f.pts))
  const table = facetPath(gem.table)

  return (
    <>
      <defs>
        {!min &&
          SHADES.map((s, i) => (
            <linearGradient key={s} id={id(`f${s}`)} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={pal[SHADES[Math.max(0, i - 1)]]} />
              <stop offset="1" stopColor={pal[s]} />
            </linearGradient>
          ))}
        <linearGradient id={id('tb')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={pal.hi} />
          <stop offset="1" stopColor={pal.lite} />
        </linearGradient>
        {!min && (
          <linearGradient id={id('sheen')} x1="0" y1="0" x2="0.6" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity={0.15 + look.glass * 0.25} />
            <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity={0.3 - look.glass * 0.15} />
          </linearGradient>
        )}
        {glow > 0 && (
          <radialGradient id={id('glow')}>
            <stop offset="0" stopColor="#fff" stopOpacity={glow} />
            <stop offset="0.45" stopColor={pal.lite} stopOpacity={glow * 0.65} />
            <stop offset="1" stopColor={pal.lite} stopOpacity="0" />
          </radialGradient>
        )}
        {!min && look.rays.length > 0 && (
          <radialGradient id={id('ray')} gradientUnits="userSpaceOnUse" cx="32" cy="33" r="32">
            <stop offset="0.2" stopColor="#fff" stopOpacity="0.85" />
            <stop offset="0.55" stopColor={pal.lite} stopOpacity="0.45" />
            <stop offset="1" stopColor={pal.lite} stopOpacity="0" />
          </radialGradient>
        )}
        {!min && look.core && (
          <radialGradient id={id('core')}>
            <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
            <stop offset="0.4" stopColor={pal.hi} stopOpacity="0.6" />
            <stop offset="1" stopColor={pal.lite} stopOpacity="0" />
          </radialGradient>
        )}
        {anim.sweep && (
          <linearGradient id={id('beam')} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.9" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        )}
        <clipPath id={id('clip')}>
          {shapes.map((d, i) => (
            <path key={i} d={d} />
          ))}
          <path d={table} />
        </clipPath>
      </defs>

      {/* 바깥 빛과 빛살(마스터) */}
      {glow > 0 && <circle cx="32" cy="33" r="32" fill={ref('glow')} className={anim.pulse ? 'tier-pulse' : undefined} />}
      {!min && look.rays.length > 0 && (
        <g fill={ref('ray')} className={anim.pulse ? 'tier-pulse' : undefined}>
          {look.rays.map((a, i) => (
            <path key={a} d={rayPath(a, i % 2 ? 24 : 31, i % 2 ? 3 : 4.5, 32, 33)} />
          ))}
        </g>
      )}

      {/* 윤곽: 면 전체를 한 번 깔고 바깥을 두른다 */}
      <g fill={pal.deep} stroke={pal.deep} strokeWidth={min ? 3.2 : glassy ? 2 : 2.6} strokeLinejoin="round">
        {shapes.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      {gem.facets.map((f, i) => (
        <path
          key={i}
          d={shapes[i]}
          fill={fillOf(f.shade)}
          strokeLinejoin="round"
          stroke={min ? 'none' : glassy ? '#fff' : pal.deep}
          strokeOpacity={glassy ? 0.3 : 0.35}
          strokeWidth="0.45"
        />
      ))}
      <path d={table} fill={ref('tb')} stroke={min ? 'none' : '#fff'} strokeOpacity="0.5" strokeWidth="0.5" />

      {!min && (
        <g clipPath={ref('clip')}>
          <rect width="64" height="64" fill={ref('sheen')} />
          {look.core && <ellipse cx="32" cy="29" rx="12" ry="10" fill={ref('core')} className={anim.pulse ? 'tier-pulse' : undefined} />}
        </g>
      )}
      {!min && (
        <path d={line(gem.edge)} fill="none" stroke="#fff" strokeOpacity={glassy ? 0.8 : 0.45} strokeWidth="0.9" strokeLinecap="round" />
      )}

      {/* 브론즈: 거친 원석의 얼룩 */}
      {(tier === 'BRONZE' || tier === null) && full && (
        <g fill={pal.deep} opacity="0.4">
          <circle cx="40" cy="31" r="1.1" />
          <circle cx="25" cy="37" r="0.9" />
          <circle cx="36" cy="42" r="0.8" />
        </g>
      )}

      {/* 다이아: 무지개빛 불꽃 */}
      {look.fire && full && (
        <g>
          <path d={starPath(46, 12, 2.2)} fill="#ffc2ec" />
          <path d={starPath(14, 33, 1.9)} fill="#fff3a6" />
          <path d={starPath(50, 38, 1.8)} fill="#b8fff2" />
        </g>
      )}

      {look.glint && !min && <path d={starPath(24, 17, look.glint)} fill="#fff" />}

      {anim.sweep && (
        <g clipPath={ref('clip')}>
          <g className="tier-sweep" style={{ animationDelay: '1.6s' }}>
            <rect x="0" y="-8" width="12" height="80" fill={ref('beam')} transform="skewX(-22)" />
            <rect x="15" y="-8" width="3.5" height="80" fill={ref('beam')} opacity="0.7" transform="skewX(-22)" />
          </g>
        </g>
      )}

      {anim.sparkles &&
        SPARKLES.map((s, i) => (
          <g key={i} className="tier-twinkle" style={{ animationDelay: `${s.delay}s` }}>
            <path d={starPath(s.at[0], s.at[1], s.r)} fill={i % 2 ? pal.hi : '#fff'} />
          </g>
        ))}
    </>
  )
}
