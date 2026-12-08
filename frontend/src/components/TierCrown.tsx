import { ACCENT, PALETTES, SHADES, SPARKLES, facetPath, rayPath, starPath, type Pt } from '../lib/tierGem'
import {
  BACK_SPIKES,
  BAND_CENTER,
  BAND_FOOT,
  BAND_FRONT,
  BAND_RIM,
  BAND_STONES,
  CROWN_INSIDE,
  CROWN_RAYS,
  FRONT_SPIKES,
} from '../lib/tierCrown'

type Props = {
  uid: string
  /** 'min'(22px 이하)은 빛살, 뒤쪽 뿔, 띠 보석을 빼고 큰 면만 그린다 */
  min: boolean
  sweep: boolean
  sparkles: boolean
  /** 바깥 빛과 빛살이 천천히 숨쉬듯 커졌다 작아진다 */
  pulse: boolean
}

const BODY = PALETTES.CHALLENGER
const BAND = ACCENT
const poly = (pts: readonly Pt[]) => `M${pts.map((p) => `${p[0]} ${p[1]}`).join('L')}`

/** 챌린저 티어: 하늘색 크리스탈 뿔에 금 띠를 두른 입체 왕관. TierIcon 이 챌린저일 때 svg 안을 이것으로 채운다 */
export function TierCrown({ uid, min, sweep, sparkles, pulse }: Props) {
  const id = (n: string) => `${uid}${n}`
  const ref = (n: string) => `url(#${uid}${n})`
  const clip = [...FRONT_SPIKES.map((s) => facetPath(s.outline)), facetPath(BAND_FRONT)]
  const c = BAND_CENTER

  return (
    <>
      <defs>
        {SHADES.map((s, i) => (
          <linearGradient key={s} id={id(`m${s}`)} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={BODY[SHADES[Math.max(0, i - 1)]]} />
            <stop offset="1" stopColor={BODY[s]} />
          </linearGradient>
        ))}
        <linearGradient id={id('cyl')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={BAND.base} />
          <stop offset="0.22" stopColor={BAND.hi} />
          <stop offset="0.45" stopColor={BAND.lite} />
          <stop offset="0.78" stopColor={BAND.dark} />
          <stop offset="1" stopColor={BAND.deep} />
        </linearGradient>
        <linearGradient id={id('cv')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="0.4" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.25" />
        </linearGradient>
        <radialGradient id={id('in')} cx="0.5" cy="0.3" r="0.8">
          <stop offset="0" stopColor={BODY.dark} />
          <stop offset="1" stopColor={BODY.deep} />
        </radialGradient>
        <radialGradient id={id('orb')} cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.35" stopColor={BODY.lite} />
          <stop offset="0.8" stopColor={BODY.base} />
          <stop offset="1" stopColor={BODY.dark} />
        </radialGradient>
        <radialGradient id={id('pearl')} cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.6" stopColor="#eef2f7" />
          <stop offset="1" stopColor="#9aa6b5" />
        </radialGradient>
        {!min && (
          <>
            <radialGradient id={id('glow')}>
              <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
              <stop offset="0.45" stopColor={BODY.lite} stopOpacity="0.65" />
              <stop offset="1" stopColor={BODY.lite} stopOpacity="0" />
            </radialGradient>
            <radialGradient id={id('ray')} gradientUnits="userSpaceOnUse" cx="32" cy="32" r="32">
              <stop offset="0.2" stopColor="#fff" stopOpacity="0.95" />
              <stop offset="0.55" stopColor={BAND.lite} stopOpacity="0.55" />
              <stop offset="1" stopColor={BAND.lite} stopOpacity="0" />
            </radialGradient>
          </>
        )}
        {sweep && (
          <linearGradient id={id('beam')} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.9" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        )}
        <clipPath id={id('clip')}>
          {clip.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </clipPath>
      </defs>

      {!min && (
        <>
          <circle cx="32" cy="32" r="32" fill={ref('glow')} className={pulse ? 'tier-pulse' : undefined} />
          <g fill={ref('ray')} className={pulse ? 'tier-pulse' : undefined}>
            {CROWN_RAYS.map((r) => (
              <path key={r.deg} d={rayPath(r.deg, r.len, r.half, 32, 32)} />
            ))}
          </g>
          {/* 뒤쪽 뿔 */}
          <g fill={BAND.deep} stroke={BAND.deep} strokeWidth="1.6" strokeLinejoin="round">
            {BACK_SPIKES.map((s, i) => (
              <path key={i} d={facetPath(s.outline)} />
            ))}
          </g>
          {BACK_SPIKES.map((s, i) => (
            <g key={i}>
              <path d={facetPath(s.left)} fill={ref(`m${s.leftShade}`)} />
              <path d={facetPath(s.right)} fill={ref(`m${s.rightShade}`)} />
              <circle cx={s.tip[0]} cy={s.tip[1] - 0.5} r="1.5" fill={ref('pearl')} stroke={BAND.deep} strokeWidth="0.5" />
            </g>
          ))}
        </>
      )}

      {/* 안쪽 */}
      <path d={facetPath(CROWN_INSIDE)} fill={ref('in')} stroke={BAND.deep} strokeWidth="1" />

      {/* 윤곽: 앞쪽 띠와 뿔을 한 번 깔아 테두리를 만든다 */}
      <g fill={BAND.deep} stroke={BAND.deep} strokeWidth={min ? 3 : 2} strokeLinejoin="round">
        {clip.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>

      {/* 앞쪽 뿔 */}
      {FRONT_SPIKES.map((s, i) => (
        <g key={i}>
          <path d={facetPath(s.left)} fill={ref(`m${s.leftShade}`)} />
          <path d={facetPath(s.right)} fill={ref(`m${s.rightShade}`)} />
          {!min && <path d={poly([s.tip, s.left[0]])} stroke="#fff" strokeOpacity="0.6" strokeWidth="0.6" />}
        </g>
      ))}

      {/* 금 띠 */}
      <path d={facetPath(BAND_FRONT)} fill={ref('cyl')} />
      <path d={facetPath(BAND_FRONT)} fill={ref('cv')} />
      {!min && (
        <>
          <path d={poly(BAND_RIM)} fill="none" stroke="#fff" strokeOpacity="0.8" strokeWidth="0.9" strokeLinecap="round" />
          <path d={poly(BAND_FOOT)} fill="none" stroke={BAND.deep} strokeOpacity="0.5" strokeWidth="0.7" />
        </>
      )}

      {/* 띠 가운데 마름모 보석과 양옆 둥근 보석 */}
      <path
        d={`M${c[0]} ${c[1] - 4.6}L${c[0] + 3.6} ${c[1]}L${c[0]} ${c[1] + 4.6}L${c[0] - 3.6} ${c[1]}Z`}
        fill={BODY.base}
        stroke={BAND.deep}
        strokeWidth="0.6"
      />
      {!min && (
        <>
          <path d={`M${c[0]} ${c[1] - 4.6}L${c[0] - 3.6} ${c[1]}L${c[0]} ${c[1]}Z`} fill={BODY.lite} />
          <path d={`M${c[0]} ${c[1]}L${c[0] + 3.6} ${c[1]}L${c[0]} ${c[1] + 4.6}Z`} fill={BODY.dark} />
          <circle cx={c[0] - 1.1} cy={c[1] - 1.6} r="0.8" fill="#fff" />
          {BAND_STONES.map((s, i) => (
            <ellipse key={i} cx={s.at[0]} cy={s.at[1]} rx={s.rx} ry={s.r} fill={ref('orb')} stroke={BAND.deep} strokeWidth="0.5" />
          ))}
        </>
      )}

      {/* 뿔 끝 구슬: 가운데는 하늘색, 나머지는 진주 */}
      {FRONT_SPIKES.map((s, i) => (
        <circle
          key={i}
          cx={s.tip[0]}
          cy={s.tip[1] - 0.8}
          r={i === 2 ? 2.8 : 2.1}
          fill={ref(i === 2 ? 'orb' : 'pearl')}
          stroke={BAND.deep}
          strokeWidth="0.5"
        />
      ))}

      {!min && (
        <>
          <path d={starPath(19, 20, 4.2)} fill="#fff" />
          <path d={starPath(46, 14, 2.2)} fill="#fff" opacity="0.9" />
        </>
      )}

      {sweep && (
        <g clipPath={ref('clip')}>
          <g className="tier-sweep" style={{ animationDelay: '2.6s' }}>
            <rect x="0" y="-8" width="12" height="80" fill={ref('beam')} transform="skewX(-22)" />
            <rect x="15" y="-8" width="3.5" height="80" fill={ref('beam')} opacity="0.7" transform="skewX(-22)" />
          </g>
        </g>
      )}

      {sparkles &&
        SPARKLES.map((s, i) => (
          <g key={i} className="tier-twinkle" style={{ animationDelay: `${s.delay}s` }}>
            <path d={starPath(s.at[0], s.at[1], s.r)} fill={i % 2 ? ACCENT.hi : '#fff'} />
          </g>
        ))}
    </>
  )
}
