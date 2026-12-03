import { useId } from 'react'
import type { TierName } from '../api'
import { TIERS } from '../data/ranking'
import { useShouldAnimate } from '../lib/motion'
import {
  ACCENT, PALETTES, SHADES, SPARKLES, TIER_ORDER, UNRANKED, facetPath, gemOf, mixHex, starPath,
  tierAura, tierGlint, tierIconAnimates, tierIconDetail, type Palette, type Pt, type Shade,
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
/** 챌린저 뒤로 퍼지는 빛살 방향(도) */
const RAYS = [-90, -64, -38, -12, 14, 40, 140, 166, 192, 218, 244]

const line = (pts: readonly Pt[]) => `M${pts.map((p) => `${p[0]} ${p[1]}`).join('L')}`

function rayPath(a: number, len: number, half: number) {
  const r = (d: number, l: number) => [32 + l * Math.cos((d * Math.PI) / 180), 30 + l * Math.sin((d * Math.PI) / 180)].map((n) => Math.round(n * 10) / 10)
  const [x1, y1] = r(a - half, len)
  const [x2, y2] = r(a + half, len)
  return `M32 30L${x1} ${y1}L${x2} ${y2}Z`
}

/** 면 하나를 채울 그라데이션. 위 티어는 대비를 크게 하고 어두운 면은 아래쪽이 비쳐 밝아져 투명해 보인다 */
function FacetGradients({ pal, prefix, glassy }: { pal: Palette; prefix: string; glassy: boolean }) {
  const ramp = [mixHex(pal.hi, '#ffffff', 0.6), pal.hi, pal.lite, pal.base, pal.dark, pal.deep, mixHex(pal.deep, '#000000', 0.35)]
  return (
    <>
      {SHADES.map((s, i) => {
        const k = i + 1
        const from = mixHex(ramp[k - 1], ramp[k], glassy ? 0.25 : 0.65)
        const to = mixHex(ramp[k], ramp[k + 1], glassy ? 0.6 : 0.3)
        const lit = glassy && (s === 'dark' || s === 'deep')
        return (
          <linearGradient key={s} id={`${prefix}${s}`} x1="0" y1="0" x2="1" y2="1">
            {lit ? (
              <>
                <stop offset="0" stopColor={to} />
                <stop offset="0.6" stopColor={ramp[k]} />
                <stop offset="1" stopColor={mixHex(ramp[k], ramp[k - 2] ?? ramp[0], 0.55)} />
              </>
            ) : (
              <>
                <stop offset="0" stopColor={from} />
                <stop offset="1" stopColor={to} />
              </>
            )}
          </linearGradient>
        )
      })}
    </>
  )
}

/** 시즌 티어 보석. 아래 티어는 거친 원석, 위로 갈수록 다듬어지고 빛나는 보석이며 크기가 작으면 잔면을 줄여 그린다 */
export function TierIcon({ tier, size = 24, animated = false, decorative = false }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const allowMotion = useShouldAnimate()
  const detail = tierIconDetail(size)
  const min = detail === 'min'
  const full = detail === 'full'
  const pal: Palette = tier ? PALETTES[tier] : UNRANKED
  const gem = gemOf(tier ?? 'BRONZE')
  const anim = tierIconAnimates(tier, size, animated, allowMotion)
  const glint = !min ? tierGlint(tier) : null
  const rank = tier ? TIER_ORDER.indexOf(tier) : -1
  const glassy = rank >= 3
  const aura = min ? 0 : tierAura(tier)
  const id = (n: string) => `${uid}${n}`
  const ref = (n: string) => `url(#${uid}${n})`
  const name = tier ? `${TIERS[tier].label} 티어` : '티어 없음'

  const facets = gem.kind === 'faceted' ? gem.facets : []
  const shapes = gem.kind === 'smooth' ? [gem.path] : facets.map((f) => facetPath(f.pts))
  // 작은 크기에서는 한 단계 밝게 칠해 어두운 면이 윤곽과 뭉치지 않게 한다
  const fillOf = (s: Shade, accent?: boolean) =>
    min ? (accent ? ACCENT : pal)[SHADES[Math.max(0, SHADES.indexOf(s) - 1)]] : ref(`${accent ? 'a' : 'f'}${s}`)

  return (
    <svg
      width={size} height={size} viewBox="0 0 64 64" className="shrink-0"
      role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : name} aria-hidden={decorative || undefined}
      focusable="false"
    >
      <defs>
        {!min && gem.kind === 'faceted' && <FacetGradients pal={pal} prefix={id('f')} glassy={glassy} />}
        {!min && tier === 'CHALLENGER' && <FacetGradients pal={ACCENT} prefix={id('a')} glassy />}
        {aura > 0 && (
          <radialGradient id={id('glow')} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor={pal.hi} stopOpacity={aura} />
            <stop offset="0.45" stopColor={pal.glow} stopOpacity={aura * 0.7} />
            <stop offset="1" stopColor={pal.glow} stopOpacity="0" />
          </radialGradient>
        )}
        <linearGradient id={id('sheen')} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={glassy ? 0.38 : 0.22} />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity={glassy ? 0.12 : 0.22} />
        </linearGradient>
        {gem.kind === 'smooth' && (
          <radialGradient id={id('stone')} gradientUnits="userSpaceOnUse" cx="25" cy="23" r="38">
            <stop offset="0" stopColor={pal.hi} />
            <stop offset="0.3" stopColor={pal.lite} />
            <stop offset="0.7" stopColor={pal.base} />
            <stop offset="1" stopColor={pal.dark} />
          </radialGradient>
        )}
        {rank >= 4 && !min && (
          <radialGradient id={id('inner')} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
            <stop offset="0.35" stopColor={pal.hi} stopOpacity="0.7" />
            <stop offset="1" stopColor={pal.lite} stopOpacity="0" />
          </radialGradient>
        )}
        {tier === 'CHALLENGER' && !min && (
          <radialGradient id={id('ray')} gradientUnits="userSpaceOnUse" cx="32" cy="30" r="32">
            <stop offset="0.15" stopColor="#fff" stopOpacity="0.9" />
            <stop offset="0.5" stopColor={pal.lite} stopOpacity="0.4" />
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
          {shapes.map((d, i) => <path key={i} d={d} />)}
        </clipPath>
      </defs>

      {/* 바깥 빛과 챌린저 빛살 */}
      {aura > 0 && <circle cx="32" cy={tier === 'CHALLENGER' ? 30 : 33} r="32" fill={ref('glow')} />}
      {tier === 'CHALLENGER' && !min && (
        <g fill={ref('ray')}>
          {RAYS.map((a, i) => <path key={a} d={rayPath(a, i % 2 ? 24 : 31, i % 2 ? 3 : 4.5)} />)}
        </g>
      )}

      {/* 마스터 빛 고리의 뒤쪽 절반 */}
      {tier === 'MASTER' && !min && (
        <ellipse cx="32" cy="34" rx="30" ry="8" transform="rotate(-18 32 34)" fill="none" stroke={pal.lite} strokeOpacity="0.55" strokeWidth="1.3" />
      )}

      {/* 윤곽: 면 전체를 한 번 깔고 바깥을 두른다. 작은 크기에서는 잔면 자리를 base 색이 채운다 */}
      <g fill={pal.deep} stroke={pal.deep} strokeWidth={min ? 3.2 : rank <= 1 ? 2.6 : 2} strokeLinejoin="round">
        {shapes.map((d, i) => <path key={i} d={d} />)}
      </g>
      {min && (
        <g fill={pal.base}>
          {shapes.map((d, i) => <path key={i} d={d} />)}
        </g>
      )}

      {gem.kind === 'smooth' ? (
        <>
          <path d={gem.path} fill={ref('stone')} />
          {!min && (
            <>
              <path d="M47 27 C53 34 51 46 40 51 C47 45 49 36 47 27 Z" fill={pal.hi} opacity="0.55" />
              <ellipse cx="24" cy="25" rx="9" ry="4.2" fill="#fff" opacity="0.75" transform="rotate(-32 24 25)" />
              <circle cx="35" cy="20" r="1.4" fill="#fff" opacity="0.9" />
            </>
          )}
          {min && <ellipse cx="24" cy="25" rx="8" ry="4" fill="#fff" opacity="0.7" transform="rotate(-32 24 25)" />}
        </>
      ) : (
        facets.map((f, i) => {
          if (min && f.fine) return null
          return (
            <path
              key={i} d={shapes[i]} fill={fillOf(f.shade, f.accent)} strokeLinejoin="round"
              stroke={min ? 'none' : glassy ? '#fff' : pal.deep}
              strokeOpacity={glassy ? 0.28 : 0.35} strokeWidth={glassy ? 0.45 : 0.6}
            />
          )
        })
      )}

      {/* 브론즈: 거친 원석의 얼룩과 긁힌 자국 */}
      {tier === 'BRONZE' && full && (
        <g fill={pal.deep} opacity="0.45">
          <circle cx="40" cy="31" r="1.3" /><circle cx="22" cy="45" r="1.1" /><circle cx="34" cy="47" r="0.9" /><circle cx="44" cy="40" r="0.8" />
        </g>
      )}

      {!min && <g clipPath={ref('clip')}><rect width="64" height="64" fill={ref('sheen')} /></g>}

      {/* 위 티어: 안에서 비치는 빛 */}
      {rank >= 4 && !min && (
        <g clipPath={ref('clip')}>
          {tier === 'DIAMOND' && <ellipse cx="32" cy="38" rx="13" ry="11" fill={ref('inner')} opacity="0.55" />}
          {tier === 'CHALLENGER' && <ellipse cx="32" cy="34" rx="11" ry="16" fill={ref('inner')} opacity="0.6" />}
        </g>
      )}

      {/* 골드·플래티넘: 윗면에 비친 반사 줄 */}
      {(tier === 'GOLD' || tier === 'PLATINUM') && !min && (
        <g clipPath={ref('clip')} fill="#fff">
          {tier === 'GOLD'
            ? <path d="M23 34 L34 21 L38 24 L27 38 Z" opacity="0.3" />
            : <>
                <path d="M26 37 L37 23 L38 27 L26 41 Z" opacity="0.4" />
                <path d="M26 43 L38 30 L38 32 L26 45 Z" opacity="0.25" />
              </>}
        </g>
      )}

      {/* 다이아: 무지개빛 불꽃 */}
      {tier === 'DIAMOND' && full && (
        <g>
          <path d={starPath(41, 17, 2.4)} fill="#ffc2ec" />
          <path d={starPath(16, 34, 2)} fill="#fff3a6" />
          <path d={starPath(46, 39, 1.9)} fill="#b8fff2" />
        </g>
      )}

      {/* 마스터: 안에서 도는 빛과 빛 고리 앞쪽 절반 */}
      {tier === 'MASTER' && !min && (
        <>
          <circle cx="32" cy="32" r="13" fill={ref('inner')} />
          {full && <path d="M25 29 A8 8 0 0 1 39 30 M39 35 A8 8 0 0 1 25 34" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="0.9" strokeLinecap="round" />}
          <g transform="rotate(-18 32 34)">
            <path d="M2 34 A30 8 0 0 0 62 34" fill="none" stroke={pal.lite} strokeOpacity="0.35" strokeWidth="3.4" />
            <path d="M2 34 A30 8 0 0 0 62 34" fill="none" stroke={pal.hi} strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="47" cy="40.9" r="1.9" fill="#fff" />
            {full && <circle cx="10.8" cy="39.7" r="1.2" fill="#fff" opacity="0.85" />}
          </g>
        </>
      )}
      {tier === 'MASTER' && min && (
        <>
          <circle cx="32" cy="32" r="8" fill={pal.hi} />
          <path d="M3 34 A29 8 0 0 0 61 34" transform="rotate(-18 32 34)" fill="none" stroke={pal.hi} strokeWidth="3" strokeLinecap="round" />
        </>
      )}

      {/* 챌린저: 받침에 박힌 작은 보석 */}
      {tier === 'CHALLENGER' && !min && (
        <g stroke={ACCENT.deep} strokeWidth="0.6">
          {[20, 32, 44].map((x) => {
            const y = x === 32 ? 54 : 53.2
            return (
              <g key={x}>
                <circle cx={x} cy={y} r={x === 32 ? 2.8 : 2.2} fill={x === 32 ? pal.base : pal.lite} />
                <circle cx={x - 0.7} cy={y - 0.7} r="0.8" fill="#fff" stroke="none" />
              </g>
            )
          })}
        </g>
      )}

      {/* 모서리 하이라이트 */}
      {gem.kind === 'faceted' && gem.edges && !min && (
        <g fill="none" stroke="#fff" strokeLinecap="round" strokeLinejoin="round" strokeOpacity={glassy ? 0.85 : 0.6} strokeWidth={full ? 1.1 : 1.4}>
          {gem.edges.map((e, i) => <path key={i} d={line(e)} />)}
        </g>
      )}

      {glint && <path d={starPath(glint.at[0], glint.at[1], glint.r)} fill="#fff" />}
      {rank >= 4 && full && <path d={starPath(tier === 'CHALLENGER' ? 46 : 52, tier === 'CHALLENGER' ? 20 : 12, 2.6)} fill="#fff" opacity="0.9" />}

      {anim.sweep && tier && (
        <g clipPath={ref('clip')}>
          <g className="tier-sweep" style={{ animationDelay: `${SWEEP_DELAY[tier] ?? 0}s` }}>
            <rect x="0" y="-8" width="12" height="80" fill={ref('beam')} transform="skewX(-22)" />
            <rect x="15" y="-8" width="3.5" height="80" fill={ref('beam')} opacity="0.7" transform="skewX(-22)" />
          </g>
        </g>
      )}

      {anim.sparkles && SPARKLES.map((s, i) => (
        <g key={i} className="tier-twinkle" style={{ animationDelay: `${s.delay}s` }}>
          <path d={starPath(s.at[0], s.at[1], s.r)} fill={i % 2 ? ACCENT.hi : '#fff'} />
        </g>
      ))}
    </svg>
  )
}
