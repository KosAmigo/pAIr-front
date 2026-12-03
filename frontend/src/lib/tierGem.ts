// 시즌 티어 보석 아이콘의 모양·색·움직임 규칙. 그림은 components/TierIcon.tsx 가 그리고, 여기는 순수 함수만 둔다(node 테스트 대상).
// 색은 TIERS(점·테두리용)와 따로 둔 아이콘 전용 팔레트다. 리그 오브 레전드 티어 색감을 참고했다.
// 위 티어일수록 크기, 면 수, 빛, 장식이 늘어나서 나란히 놓으면 등급 차이가 바로 읽히게 한다.
import type { TierName } from '../api'

export type Pt = readonly [number, number]
/** 면의 밝기 단계. hi 가 가장 밝고 deep 이 가장 어둡다 */
export type Shade = 'hi' | 'lite' | 'base' | 'dark' | 'deep'
export type Palette = Record<Shade, string> & { glow: string }

export const TIER_ORDER: readonly TierName[] = ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'DIAMOND', 'MASTER', 'CHALLENGER']
export const SHADES: readonly Shade[] = ['hi', 'lite', 'base', 'dark', 'deep']

export const PALETTES: Record<TierName, Palette> = {
  BRONZE: { hi: '#d9a37a', lite: '#b97a4c', base: '#8f5530', dark: '#66391d', deep: '#3d2111', glow: '#a8653a' },
  SILVER: { hi: '#ffffff', lite: '#dfe4ea', base: '#aab4bf', dark: '#77828f', deep: '#454d58', glow: '#c3ccd6' },
  GOLD: { hi: '#fff6c2', lite: '#ffd95a', base: '#f2ac1c', dark: '#b8740a', deep: '#6e3f08', glow: '#ffc93a' },
  PLATINUM: { hi: '#e2fffa', lite: '#7ff0dc', base: '#25bfae', dark: '#0f857e', deep: '#08484d', glow: '#3fe6d0' },
  DIAMOND: { hi: '#eef8ff', lite: '#93cfff', base: '#4594f5', dark: '#2259cf', deep: '#0f2a80', glow: '#5aa8ff' },
  MASTER: { hi: '#f8e8ff', lite: '#dc9dff', base: '#a654ec', dark: '#6b22b5', deep: '#360f63', glow: '#c06bff' },
  CHALLENGER: { hi: '#ffffff', lite: '#b2ecff', base: '#4cc2f7', dark: '#1d7fcf', deep: '#0b3b86', glow: '#6fd8ff' },
}
/** 챌린저의 금색 받침 */
export const ACCENT: Palette = { hi: '#fff8d1', lite: '#ffe07a', base: '#f5b52a', dark: '#b97a0c', deep: '#5e3606', glow: '#ffd24d' }
/** 티어 없음(배치 전) 회색 원석 */
export const UNRANKED: Palette = { hi: '#e9ecef', lite: '#ced4da', base: '#adb5bd', dark: '#868e96', deep: '#5c636a', glow: '#adb5bd' }

export type Facet = {
  pts: Pt[]
  shade: Shade
  /** 작은 크기에서는 빼는 잔면(아래에 base 색 윤곽이 깔려 있어 빈틈이 안 보인다) */
  fine?: boolean
  /** 금색 받침(챌린저) */
  accent?: boolean
}
export type Gem =
  | { kind: 'faceted'; facets: Facet[]; edges?: Pt[][] }
  | { kind: 'smooth'; path: string }

const rad = (deg: number) => (deg * Math.PI) / 180
const r2 = (n: number) => Math.round(n * 100) / 100

/** 두 #rrggbb 색을 t(0..1) 비율로 섞는다 */
export function mixHex(a: string, b: string, t: number): string {
  const ch = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16)
  return `#${[0, 1, 2].map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t).toString(16).padStart(2, '0')).join('')}`
}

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

const darker = (s: Shade, n = 1): Shade => SHADES[Math.min(SHADES.length - 1, SHADES.indexOf(s) + n)]
const angleOf = (x: number, y: number, cx: number, cy: number) => (Math.atan2(y - cy, x - cx) * 180) / Math.PI

/** 바깥 다각형과 안쪽 다각형 사이를 변마다 사다리꼴 면으로 채운다 */
export function ringFacets(outer: Pt[], inner: Pt[], cx: number, cy: number, fine = false): Facet[] {
  return outer.map((o, i) => {
    const j = (i + 1) % outer.length
    const mx = (o[0] + outer[j][0]) / 2
    const my = (o[1] + outer[j][1]) / 2
    return { pts: [o, outer[j], inner[j], inner[i]], shade: shadeForAngle(angleOf(mx, my, cx, cy)), fine }
  })
}

/** 브릴리언트 컷의 별 모양 띠: 바깥 꼭짓점과 반 칸 돌린 안쪽 꼭짓점을 삼각형으로 엇갈려 잇는다 */
function brilliantRing(outer: Pt[], inner: Pt[], cx: number, cy: number, fineSecond: boolean): Facet[] {
  const n = outer.length
  const out: Facet[] = []
  for (let k = 0; k < n; k++) {
    const o1 = outer[k]
    const o2 = outer[(k + 1) % n]
    const i1 = inner[k]
    const i2 = inner[(k + 1) % n]
    const s = shadeForAngle(angleOf((o1[0] + o2[0]) / 2, (o1[1] + o2[1]) / 2, cx, cy))
    out.push({ pts: [o1, o2, i1], shade: s })
    out.push({ pts: [i1, i2, o2], shade: darker(s), fine: fineSecond })
  }
  return out
}

/** 모서리를 깎은 직사각형(에메랄드 컷 한 층) */
function cutRect(cx: number, cy: number, hw: number, hh: number, c: number): Pt[] {
  return [
    [cx - hw + c, cy - hh], [cx + hw - c, cy - hh], [cx + hw, cy - hh + c], [cx + hw, cy + hh - c],
    [cx + hw - c, cy + hh], [cx - hw + c, cy + hh], [cx - hw, cy + hh - c], [cx - hw, cy - hh + c],
  ]
}

/** 챌린저 결정 한 개(육각기둥 끝). 왼쪽 면은 밝고 오른쪽 면은 어둡다 */
function crystal(cx: number, top: number, w: number, bottom: number, rotDeg: number, pivot: Pt, fine: boolean): Facet[] {
  const sh = top + w * 0.85
  const rot = (p: Pt): Pt => {
    const a = rad(rotDeg)
    const dx = p[0] - pivot[0]
    const dy = p[1] - pivot[1]
    return [r2(pivot[0] + dx * Math.cos(a) - dy * Math.sin(a)), r2(pivot[1] + dx * Math.sin(a) + dy * Math.cos(a))]
  }
  const tip: Pt = [cx, top]
  const sl: Pt = [cx - w / 2, sh]
  const sr: Pt = [cx + w / 2, sh]
  const ml: Pt = [cx - w * 0.17, sh + w * 0.12]
  const mr: Pt = [cx + w * 0.17, sh + w * 0.12]
  const bl: Pt = [cx - w / 2, bottom]
  const br: Pt = [cx + w / 2, bottom]
  const bml: Pt = [cx - w * 0.17, bottom]
  const bmr: Pt = [cx + w * 0.17, bottom]
  return [
    { pts: [sl, ml, bml, bl].map(rot), shade: 'lite' },
    { pts: [ml, mr, bmr, bml].map(rot), shade: 'base' },
    { pts: [mr, sr, br, bmr].map(rot), shade: 'dark' },
    { pts: [tip, sl, ml].map(rot), shade: 'hi' },
    { pts: [tip, ml, mr].map(rot), shade: 'lite', fine },
    { pts: [tip, mr, sr].map(rot), shade: 'base', fine },
  ]
}

function buildGem(tier: TierName): Gem {
  switch (tier) {
    case 'BRONZE': {
      // 거칠고 면이 적은 원석. 크기도 가장 작고 빛이 없다
      const v: Pt[] = [[12, 41], [18, 27], [29, 20], [42, 22], [51, 33], [47, 48], [27, 54]]
      const c1: Pt = [29, 33]
      const c2: Pt = [38, 40]
      return {
        kind: 'faceted',
        facets: [
          { pts: [v[0], v[1], c1], shade: 'lite' },
          { pts: [v[1], v[2], c1], shade: 'hi' },
          { pts: [v[2], v[3], c2, c1], shade: 'lite' },
          { pts: [v[3], v[4], c2], shade: 'base' },
          { pts: [v[4], v[5], c2], shade: 'dark' },
          { pts: [v[5], v[6], c2], shade: 'deep' },
          { pts: [v[6], v[0], c1, c2], shade: 'base' },
        ],
      }
    }
    case 'SILVER':
      // 매끈하게 간 돌(면 없이 부드러운 그라데이션과 윤기)
      return { kind: 'smooth', path: 'M11 37 C10 25 20 15 32.5 15 C45 15 54 25 53 37 C52 48 43 55 31.5 55 C20 55 12 48 11 37 Z' }
    case 'GOLD': {
      // 단순하게 깎은 세로 육각 보석: 바깥 여섯 면과 넓은 윗면
      const o = polygon(32, 33, 19, 23.5, 6, -90)
      const i = polygon(32, 32, 9, 11.5, 6, -90)
      return {
        kind: 'faceted',
        facets: [...ringFacets(o, i, 32, 33), { pts: i, shade: 'hi' }],
        edges: [[o[4], o[5], o[0]], [i[3], i[4], i[5]]],
      }
    }
    case 'PLATINUM': {
      // 직사각 계단식 컷(에메랄드 컷): 세 층 계단과 거울 같은 윗면
      const a = cutRect(32, 33, 19, 24.5, 7)
      const b = cutRect(32, 33, 14.5, 20, 5.5)
      const c = cutRect(32, 33, 10, 15.5, 4)
      const t = cutRect(32, 33, 6, 11.5, 2.5)
      return {
        kind: 'faceted',
        facets: [...ringFacets(a, b, 32, 33), ...ringFacets(b, c, 32, 33, true), ...ringFacets(c, t, 32, 33, true), { pts: t, shade: 'lite' }],
        edges: [[a[6], a[7], a[0], a[1]], [t[6], t[7], t[0]]],
      }
    }
    case 'DIAMOND': {
      // 면이 많은 브릴리언트 컷(옆모습): 윗부분 여덟 면, 띠, 아랫부분 열두 면
      const T: Pt[] = [[21, 9], [32, 9], [43, 9]]
      const G: Pt[] = [[5, 24], [13, 24], [22, 24], [32, 24], [42, 24], [51, 24], [59, 24]]
      const P: Pt[] = [[6, 27], [13, 27], [22, 27], [32, 27], [42, 27], [51, 27], [58, 27]]
      const C: Pt = [32, 59]
      const crown: Facet[] = [
        { pts: [G[0], T[0], G[1]], shade: 'lite' },
        { pts: [G[1], T[0], G[2]], shade: 'hi' },
        { pts: [G[2], T[0], G[3]], shade: 'lite', fine: true },
        { pts: [T[0], T[1], G[3]], shade: 'hi' },
        { pts: [T[1], T[2], G[3]], shade: 'lite' },
        { pts: [G[3], T[2], G[4]], shade: 'base', fine: true },
        { pts: [G[4], T[2], G[5]], shade: 'base' },
        { pts: [G[5], T[2], G[6]], shade: 'dark' },
      ]
      const girdle: Facet[] = [
        { pts: [G[0], G[3], P[3], P[0]], shade: 'lite', fine: true },
        { pts: [G[3], G[6], P[6], P[3]], shade: 'dark', fine: true },
      ]
      const pav: Shade[] = ['dark', 'base', 'hi', 'lite', 'base', 'deep']
      const pavilion: Facet[] = pav.flatMap((shade, k) => {
        const mid: Pt = [(P[k][0] + P[k + 1][0]) / 2, 27]
        return [
          { pts: [P[k], mid, C], shade, fine: false },
          { pts: [mid, P[k + 1], C], shade: darker(shade), fine: true },
        ]
      })
      return {
        kind: 'faceted',
        facets: [...crown, ...girdle, ...pavilion],
        edges: [[G[0], T[0], T[2]], [P[2], C]],
      }
    }
    case 'MASTER': {
      // 둥근 브릴리언트(위에서 본 모습): 별 모양 두 띠와 윗면. 안쪽 빛과 고리는 TierIcon 이 얹는다
      const o = polygon(32, 32, 22, 22, 12, -105)
      const m = polygon(32, 32, 15, 15, 12, -90)
      const t = polygon(32, 32, 8.5, 8.5, 12, -75)
      return {
        kind: 'faceted',
        facets: [...brilliantRing(o, m, 32, 32, true), ...brilliantRing(m, t, 32, 32, true), { pts: t, shade: 'lite', fine: true }],
        edges: [[o[6], o[7], o[8], o[9]]],
      }
    }
    case 'CHALLENGER': {
      // 다섯 결정이 모인 왕관 모양 덩어리와 금색 받침
      const farL = crystal(13, 22, 9, 48, -28, [15, 48], true)
      const farR = crystal(51, 22, 9, 48, 28, [49, 48], true)
      const nearL = crystal(22, 11, 11.5, 48, -14, [22, 48], true)
      const nearR = crystal(42, 11, 11.5, 48, 14, [42, 48], true)
      const mid = crystal(32, 2, 14, 48, 0, [32, 48], false)
      // 받침은 가운데가 앞으로 나온 둥근 띠: 윗면 테, 앞면, 아래 테
      const arc = (y: number, x0: number, x1: number, bulge: number): Pt[] =>
        [0, 0.25, 0.5, 0.75, 1].map((t) => [r2(x0 + (x1 - x0) * t), r2(y + bulge * 4 * t * (1 - t))] as Pt)
      const top = arc(44.5, 8, 56, 2.2)
      const lip = arc(47.5, 8.6, 55.4, 2.4)
      const bot = arc(57.5, 12.5, 51.5, 2.4)
      const foot = arc(60.5, 13.5, 50.5, 2.2)
      const band: Facet[] = [
        { pts: [...top, ...[...bot].reverse()], shade: 'base', accent: true },
        { pts: [...top, ...[...lip].reverse()], shade: 'hi', accent: true, fine: true },
        { pts: [...bot, ...[...foot].reverse()], shade: 'dark', accent: true, fine: true },
      ]
      return {
        kind: 'faceted',
        facets: [...farL, ...farR, ...nearL, ...nearR, ...mid, ...band],
        edges: [[[32, 2], [25, 13.9]], lip],
      }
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

/** 바깥 빛의 세기(0이면 없음). 원석(브론즈·실버)은 빛나지 않고 위로 갈수록 강해진다 */
export function tierAura(tier: TierName | null): number {
  const rank = tier ? TIER_ORDER.indexOf(tier) : -1
  return [0, 0, 0, 0.22, 0.36, 0.5, 0.6, 0.72][rank + 1]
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

/** 반사광 별 위치(골드부터). 위 티어일수록 크다 */
export function tierGlint(tier: TierName | null): { at: Pt; r: number } | null {
  switch (tier) {
    case 'GOLD': return { at: [25, 23], r: 3.6 }
    case 'PLATINUM': return { at: [22, 15], r: 4.6 }
    case 'DIAMOND': return { at: [22, 13], r: 6.5 }
    case 'MASTER': return { at: [22, 17], r: 6 }
    case 'CHALLENGER': return { at: [28, 13], r: 6.5 }
    default: return null
  }
}

/** 챌린저 둘레에 흩어지는 입자 */
export const SPARKLES: readonly { at: Pt; r: number; delay: number }[] = [
  { at: [7, 13], r: 3.6, delay: 0 },
  { at: [58, 30], r: 3.2, delay: 1.1 },
  { at: [53, 7], r: 2.8, delay: 2.2 },
  { at: [5, 36], r: 2.6, delay: 2.9 },
]

/** 네 갈래 반짝이 별 경로 */
export function starPath(x: number, y: number, r: number): string {
  const k = r * 0.22
  return `M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`
}
