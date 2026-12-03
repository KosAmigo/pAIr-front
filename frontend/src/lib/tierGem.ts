// 시즌 티어 보석 아이콘의 모양·색·움직임 규칙. 그림은 components/TierIcon.tsx 가 그리고, 여기는 순수 함수만 둔다(node 테스트 대상).
// 색은 TIERS(점·테두리용)와 따로 둔 아이콘 전용 팔레트다. 리그 오브 레전드 티어 색감을 참고했다.
import type { TierName } from '../api'

export type Pt = readonly [number, number]
/** 면의 밝기 단계. hi 가 가장 밝고 deep 이 가장 어둡다 */
export type Shade = 'hi' | 'lite' | 'base' | 'dark' | 'deep'
export type Palette = Record<Shade, string> & { glow: string }

export const TIER_ORDER: readonly TierName[] = ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'DIAMOND', 'MASTER', 'CHALLENGER']

export const PALETTES: Record<TierName, Palette> = {
  BRONZE: { hi: '#f3c9a3', lite: '#dd9a62', base: '#b36b3a', dark: '#7f4423', deep: '#4a2712', glow: '#c47a45' },
  SILVER: { hi: '#f7f9fb', lite: '#d3d9e0', base: '#a6b0bb', dark: '#727d8a', deep: '#444c57', glow: '#b8c2cc' },
  GOLD: { hi: '#fff2ae', lite: '#ffd54a', base: '#f0a817', dark: '#b87408', deep: '#74430a', glow: '#ffc730' },
  PLATINUM: { hi: '#d6fff7', lite: '#72e8d4', base: '#27b8a8', dark: '#12807a', deep: '#0a4a4e', glow: '#35d3c0' },
  DIAMOND: { hi: '#e3f3ff', lite: '#86c8ff', base: '#3d8df0', dark: '#2159c4', deep: '#112c7a', glow: '#4f9bff' },
  MASTER: { hi: '#f5deff', lite: '#d290ff', base: '#9b4fe0', dark: '#6422a8', deep: '#38125f', glow: '#b062ff' },
  CHALLENGER: { hi: '#ffffff', lite: '#a2e5ff', base: '#41b8f2', dark: '#1b79c4', deep: '#0c3d82', glow: '#5fd0ff' },
}
/** 챌린저의 금색 받침 */
export const ACCENT: Palette = PALETTES.GOLD
/** 티어 없음(배치 전) 회색 원석 */
export const UNRANKED: Palette = { hi: '#e9ecef', lite: '#ced4da', base: '#adb5bd', dark: '#868e96', deep: '#5c636a', glow: '#adb5bd' }

export type Facet = {
  pts: Pt[]
  shade: Shade
  /** 작은 크기에서는 빼고 base 색으로 합치는 잔면 */
  fine?: boolean
  /** 금색 받침(챌린저) */
  accent?: boolean
}
export type Gem =
  | { kind: 'faceted'; facets: Facet[] }
  | { kind: 'smooth'; path: string }

const rad = (deg: number) => (deg * Math.PI) / 180
const r2 = (n: number) => Math.round(n * 100) / 100

/** 정다각형(타원) 꼭짓점 */
export function polygon(cx: number, cy: number, rx: number, ry: number, n: number, startDeg: number): Pt[] {
  return Array.from({ length: n }, (_, i) => {
    const a = rad(startDeg + (360 / n) * i)
    return [r2(cx + rx * Math.cos(a)), r2(cy + ry * Math.sin(a))] as Pt
  })
}

/** 빛이 왼쪽 위에서 온다고 보고, 면이 바라보는 방향(도, 0=오른쪽 90=아래)으로 밝기를 정한다 */
export function shadeForAngle(facingDeg: number): Shade {
  const d = (((facingDeg + 135) % 360) + 360) % 360
  const diff = d > 180 ? 360 - d : d
  if (diff < 32) return 'hi'
  if (diff < 72) return 'lite'
  if (diff < 112) return 'base'
  if (diff < 150) return 'dark'
  return 'deep'
}

/** 바깥 다각형과 안쪽 다각형 사이를 변마다 사다리꼴 면으로 채운다 */
export function ringFacets(outer: Pt[], inner: Pt[], cx: number, cy: number, fine = false): Facet[] {
  return outer.map((o, i) => {
    const j = (i + 1) % outer.length
    const mx = (o[0] + outer[j][0]) / 2 - cx
    const my = (o[1] + outer[j][1]) / 2 - cy
    return { pts: [o, outer[j], inner[j], inner[i]], shade: shadeForAngle((Math.atan2(my, mx) * 180) / Math.PI), fine }
  })
}

/** 챌린저 결정 한 개. 가운데 선을 따라 왼쪽은 밝고 오른쪽은 어둡다 */
function crystal(cx: number, top: number, w: number, h: number, rotDeg: number, pivot: Pt): Facet[] {
  const sh = top + w * 0.7
  const bot = top + h
  const apex = bot + w * 0.35
  const rot = (p: Pt): Pt => {
    const a = rad(rotDeg)
    const dx = p[0] - pivot[0]
    const dy = p[1] - pivot[1]
    return [r2(pivot[0] + dx * Math.cos(a) - dy * Math.sin(a)), r2(pivot[1] + dx * Math.sin(a) + dy * Math.cos(a))]
  }
  const tip: Pt = [cx, top]
  const sl: Pt = [cx - w / 2, sh]
  const sr: Pt = [cx + w / 2, sh]
  const bl: Pt = [cx - w / 2, bot]
  const br: Pt = [cx + w / 2, bot]
  const ap: Pt = [cx, apex]
  return [
    { pts: [tip, sl, bl, ap].map(rot), shade: 'lite' },
    { pts: [tip, sr, br, ap].map(rot), shade: 'dark' },
    { pts: [tip, sl, sr].map(rot), shade: 'hi', fine: true },
  ]
}

function buildGem(tier: TierName): Gem {
  switch (tier) {
    case 'BRONZE': {
      // 거칠고 면이 적은 원석
      const v: Pt[] = [[9, 41], [17, 21], [31, 10], [47, 17], [55, 36], [43, 52], [23, 55]]
      const c: Pt = [36, 31]
      const shades: Shade[] = ['lite', 'hi', 'hi', 'base', 'dark', 'deep', 'base']
      return { kind: 'faceted', facets: v.map((p, i) => ({ pts: [p, v[(i + 1) % v.length], c], shade: shades[i] })) }
    }
    case 'SILVER':
      // 매끈하게 간 돌(면 없이 부드러운 그라데이션)
      return { kind: 'smooth', path: 'M11 36 C9 24 20 13 33 13 C47 13 57 24 55 37 C53 49 42 56 30 56 C19 56 12 48 11 36 Z' }
    case 'GOLD': {
      // 단순하게 깎은 육각 보석: 바깥 여섯 면과 가운데 윗면
      const o = polygon(32, 32, 23, 25, 6, -90)
      const i = polygon(32, 32, 10, 11, 6, -90)
      return { kind: 'faceted', facets: [...ringFacets(o, i, 32, 32), { pts: i, shade: 'hi' }] }
    }
    case 'PLATINUM': {
      // 직사각 계단식 컷(에메랄드 컷)
      const o = polygon(32, 32, 24, 26, 8, -112.5)
      const m = polygon(32, 32, 17, 19, 8, -112.5)
      const i = polygon(32, 32, 10, 12, 8, -112.5)
      return { kind: 'faceted', facets: [...ringFacets(o, m, 32, 32), ...ringFacets(m, i, 32, 32, true), { pts: i, shade: 'lite' }] }
    }
    case 'DIAMOND': {
      // 면이 많은 브릴리언트 컷(옆모습): 윗부분 여섯 면과 아랫부분 여섯 면
      const t: Pt[] = [[22, 10], [32, 10], [42, 10]]
      const g: Pt[] = [[8, 25], [18, 25], [25, 25], [32, 25], [39, 25], [46, 25], [56, 25]]
      const c: Pt = [32, 57]
      const crown: Facet[] = [
        { pts: [g[0], t[0], g[1]], shade: 'lite' },
        { pts: [t[0], g[1], g[2]], shade: 'hi', fine: true },
        { pts: [t[0], t[1], g[3], g[2]], shade: 'hi' },
        { pts: [t[1], t[2], g[4], g[3]], shade: 'lite' },
        { pts: [t[2], g[4], g[5]], shade: 'base', fine: true },
        { pts: [t[2], g[5], g[6]], shade: 'dark' },
      ]
      const pav: Shade[] = ['dark', 'base', 'hi', 'lite', 'dark', 'deep']
      const pavilion: Facet[] = pav.map((shade, k) => ({ pts: [g[k], g[k + 1], c], shade, fine: k === 1 || k === 4 }))
      return { kind: 'faceted', facets: [...crown, ...pavilion] }
    }
    case 'MASTER': {
      // 둥근 브릴리언트: 안쪽에서 빛이 도는 핵. 핵은 TierIcon 이 빛 그라데이션으로 얹는다
      const o = polygon(32, 32, 24, 24, 12, -105)
      const m = polygon(32, 32, 16, 16, 12, -105)
      const i = polygon(32, 32, 9, 9, 12, -105)
      return { kind: 'faceted', facets: [...ringFacets(o, m, 32, 32), ...ringFacets(m, i, 32, 32, true)] }
    }
    case 'CHALLENGER': {
      // 여러 결정이 모인 왕관 모양 덩어리와 금색 받침
      const left = crystal(16, 17, 13, 26, -14, [16, 43])
      const right = crystal(48, 17, 13, 26, 14, [48, 43])
      const mid = crystal(32, 3, 18, 36, 0, [32, 39])
      const band: Facet[] = [
        { pts: [[8, 51], [56, 51], [52, 59], [12, 59]], shade: 'base', accent: true },
        { pts: [[8, 51], [56, 51], [55, 53.5], [9, 53.5]], shade: 'hi', accent: true, fine: true },
        { pts: [[12, 59], [52, 59], [51, 61], [13, 61]], shade: 'deep', accent: true, fine: true },
      ]
      return { kind: 'faceted', facets: [...left, ...right, ...mid, ...band] }
    }
  }
}

const GEMS = new Map<TierName, Gem>()
export function gemOf(tier: TierName): Gem {
  let g = GEMS.get(tier)
  if (!g) { g = buildGem(tier); GEMS.set(tier, g) }
  return g
}

export function facetPath(pts: readonly Pt[]): string {
  return `M${pts.map((p) => `${p[0]} ${p[1]}`).join('L')}Z`
}

/** 그림 크기별 디테일. 16px 근처에서는 잔면·반사광·빛을 빼서 윤곽과 큰 면만 남긴다 */
export type Detail = 'min' | 'mid' | 'full'
export function tierIconDetail(size: number): Detail {
  if (size <= 22) return 'min'
  if (size <= 40) return 'mid'
  return 'full'
}

/** 위 티어만 반짝인다. 빛줄기는 다이아·마스터·챌린저, 반짝임 입자는 챌린저만 */
export function tierMotion(tier: TierName | null): { sweep: boolean; sparkles: boolean } {
  if (tier === 'DIAMOND' || tier === 'MASTER') return { sweep: true, sparkles: false }
  if (tier === 'CHALLENGER') return { sweep: true, sparkles: true }
  return { sweep: false, sparkles: false }
}

/** 실제로 움직일지: 요청이 있고, 움직임 줄이기가 아니고, 티어가 위쪽이고, 너무 작지 않을 때 */
export function tierIconAnimates(tier: TierName | null, size: number, animated: boolean, allowMotion: boolean) {
  const m = tierMotion(tier)
  const on = animated && allowMotion && tierIconDetail(size) !== 'min'
  return { sweep: on && m.sweep, sparkles: on && m.sparkles && size >= 28 }
}

/** 반짝임 위치(다이아 이상). 보석마다 반사광 별이 한 군데 */
export function tierGlint(tier: TierName | null): { at: Pt; r: number } | null {
  switch (tier) {
    case 'GOLD': return { at: [21, 18], r: 4 }
    case 'PLATINUM': return { at: [20, 17], r: 4.5 }
    case 'DIAMOND': return { at: [22, 15], r: 7 }
    case 'MASTER': return { at: [20, 16], r: 6 }
    case 'CHALLENGER': return { at: [27, 12], r: 7.5 }
    default: return null
  }
}

/** 챌린저 둘레에 흩어지는 입자 */
export const SPARKLES: readonly { at: Pt; r: number; delay: number }[] = [
  { at: [8, 14], r: 4, delay: 0 },
  { at: [57, 24], r: 3.5, delay: 1.1 },
  { at: [52, 6], r: 3, delay: 2.2 },
  { at: [6, 40], r: 2.8, delay: 2.9 },
]

/** 네 갈래 반짝이 별 경로 */
export function starPath(x: number, y: number, r: number): string {
  const k = r * 0.22
  return `M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`
}
