// 시즌 티어 아이콘의 색, 티어별 꾸밈, 보석 면 계산. 그림은 components/TierIcon.tsx(보석)와 TierCrown.tsx(챌린저 왕관)가 그린다.
// 브론즈~마스터는 같은 입체 보석(위에서 살짝 내려다본 브릴리언트 컷)이고 색과 면 수, 빛만 다르다. 챌린저는 크리스탈 왕관.
// 색은 리그 오브 레전드 티어 색감을 참고했다. 순수 함수만 둔다(node 테스트 대상).
import type { TierName } from '../api'

export type Pt = readonly [number, number]
/** 면의 밝기 단계. hi 가 가장 밝고 deep 이 가장 어둡다 */
export type Shade = 'hi' | 'lite' | 'base' | 'dark' | 'deep'
export type Palette = Record<Shade, string> & { glow: string }

export const TIER_ORDER: readonly TierName[] = ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'DIAMOND', 'MASTER', 'CHALLENGER']
export const SHADES: readonly Shade[] = ['hi', 'lite', 'base', 'dark', 'deep']

export const PALETTES: Record<TierName, Palette> = {
  BRONZE: { hi: '#e8b58c', lite: '#c4875a', base: '#94592f', dark: '#663a1c', deep: '#3a200e', glow: '#a8653a' },
  SILVER: { hi: '#ffffff', lite: '#dde3ea', base: '#a9b4c0', dark: '#737e8c', deep: '#3e4651', glow: '#c3ccd6' },
  GOLD: { hi: '#fff6c2', lite: '#ffd95a', base: '#f0aa1c', dark: '#b0700a', deep: '#5e3505', glow: '#ffc93a' },
  PLATINUM: { hi: '#e2fffa', lite: '#7ff0dc', base: '#25bfae', dark: '#0f857e', deep: '#07444a', glow: '#3fe6d0' },
  DIAMOND: { hi: '#eef6ff', lite: '#9fc4ff', base: '#5a86f2', dark: '#2f4fc4', deep: '#13226b', glow: '#7aa2ff' },
  MASTER: { hi: '#f8e8ff', lite: '#dc9dff', base: '#a654ec', dark: '#6b22b5', deep: '#30105a', glow: '#c06bff' },
  CHALLENGER: { hi: '#ffffff', lite: '#b2ecff', base: '#4cc2f7', dark: '#1d7fcf', deep: '#0b3b86', glow: '#6fd8ff' },
}
/** 챌린저 왕관의 금 띠 */
export const ACCENT: Palette = { hi: '#fff8d1', lite: '#ffe07a', base: '#f5b52a', dark: '#b97a0c', deep: '#5e3606', glow: '#ffd24d' }
/** 티어 없음(배치 전) 회색 원석 */
export const UNRANKED: Palette = { hi: '#e9ecef', lite: '#ced4da', base: '#adb5bd', dark: '#868e96', deep: '#5c636a', glow: '#adb5bd' }

/** 티어별 꾸밈. 위 티어일수록 면이 많고 유리처럼 맑고 빛난다 */
export type TierLook = {
  /** 보석 둘레 꼭짓점 수(면 수) */
  facets: 8 | 12 | 16
  /** 0이면 탁한 돌, 1이면 맑은 유리 */
  glass: number
  /** 바깥 빛 세기(0이면 없음) */
  glow: number
  /** 왼쪽 위 반사광 별 크기 */
  glint: number | null
  /** 뒤로 퍼지는 빛살 방향(도) */
  rays: readonly number[]
  /** 다이아의 무지개빛 불꽃 */
  fire: boolean
  /** 안에서 비치는 빛 */
  core: boolean
}

const RAYS_FULL = [-90, -62, -34, -118, -146, -6, -174, 22, 158]
const LOOKS: Record<TierName, TierLook> = {
  BRONZE: { facets: 8, glass: 0, glow: 0, glint: null, rays: [], fire: false, core: false },
  SILVER: { facets: 8, glass: 0.5, glow: 0, glint: null, rays: [], fire: false, core: false },
  GOLD: { facets: 12, glass: 0.7, glow: 0.18, glint: 3.5, rays: [], fire: false, core: false },
  PLATINUM: { facets: 12, glass: 1, glow: 0.3, glint: 4.5, rays: [], fire: false, core: false },
  DIAMOND: { facets: 16, glass: 1, glow: 0.4, glint: 5, rays: [], fire: true, core: false },
  MASTER: { facets: 16, glass: 1, glow: 0.85, glint: 6, rays: RAYS_FULL, fire: false, core: true },
  CHALLENGER: { facets: 16, glass: 1, glow: 0.95, glint: 6.5, rays: RAYS_FULL, fire: false, core: true },
}
const UNRANKED_LOOK: TierLook = LOOKS.BRONZE

export function tierLook(tier: TierName | null): TierLook {
  return tier ? LOOKS[tier] : UNRANKED_LOOK
}

const rad = (deg: number) => (deg * Math.PI) / 180
const r2 = (n: number) => Math.round(n * 100) / 100

/** 두 #rrggbb 색을 t(0..1) 비율로 섞는다 */
export function mixHex(a: string, b: string, t: number): string {
  const ch = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16)
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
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

const lighter = (s: Shade): Shade => SHADES[Math.max(0, SHADES.indexOf(s) - 1)]

export type Facet = { pts: Pt[]; shade: Shade }
export type Gem = {
  /** 아래쪽(앞 절반) 면과 위쪽 둘레 면 */
  facets: Facet[]
  /** 맨 위 평평한 면 */
  table: Pt[]
  /** 앞쪽 모서리 반사선 */
  edge: Pt[]
}

/** 보석 세로 위치. 윗면 꼭대기(13.6)부터 아래 끝(53)까지의 가운데가 64칸 가운데(33)에 오게 맞춘 값(광학 정렬) */
const GIRDLE_Y = 25
const TABLE_Y = 18
const CULET_Y = 53

/** 둘레 타원(가로 24, 세로 8)과 그보다 위에 뜬 윗면 타원, 아래 끝점으로 입체 브릴리언트 컷을 만든다 */
function buildGem(n: number): Gem {
  const off = 180 / n
  const girdle = Array.from({ length: n }, (_, k) => {
    const a = (360 * k) / n + off
    return { a, p: [r2(32 + 24 * Math.cos(rad(a))), r2(GIRDLE_Y + 8 * Math.sin(rad(a)))] as Pt }
  })
  const half = n / 2
  const table = Array.from({ length: half }, (_, j) => {
    const a = girdle[2 * j].a
    return [r2(32 + 13 * Math.cos(rad(a))), r2(TABLE_Y + 4.4 * Math.sin(rad(a)))] as Pt
  })
  const culet: Pt = [32, CULET_Y]
  const facets: Facet[] = []
  // 아래쪽: 앞 절반 둘레에서 끝점으로 모이는 삼각형. 왼쪽이 밝다
  for (let k = 0; k < n; k++) {
    const a = girdle[k]
    const b = girdle[(k + 1) % n]
    const mid = (a.a + b.a + (b.a < a.a ? 360 : 0)) / 2
    if (Math.sin(rad(mid)) <= 0) continue
    const left = -Math.cos(rad(mid))
    facets.push({ pts: [a.p, b.p, culet], shade: SHADES[Math.max(1, Math.min(4, Math.round(2.6 - left * 1.6)))] })
  }
  // 위쪽: 윗면 변마다 별 면 하나와 양옆 둘레 면 둘
  for (let j = 0; j < half; j++) {
    const t1 = table[j]
    const t2 = table[(j + 1) % half]
    const g0 = girdle[2 * j]
    const g1 = girdle[2 * j + 1]
    const g2 = girdle[(2 * j + 2) % n]
    facets.push(
      { pts: [t1, g0.p, g1.p], shade: shadeForAngle(g0.a + off) },
      { pts: [t2, g1.p, g2.p], shade: shadeForAngle(g1.a + off) },
      { pts: [t1, t2, g1.p], shade: lighter(shadeForAngle(g1.a)) },
    )
  }
  const q = Math.floor(n / 4)
  // 앞쪽 가운데 둘레점에서 윗면 앞 변으로 이어지는 반사선
  return { facets, table, edge: [girdle[half].p, table[q], table[q + 1]] }
}

const GEMS = new Map<number, Gem>()
export function gemOf(tier: TierName | null): Gem {
  const n = tierLook(tier).facets
  let g = GEMS.get(n)
  if (!g) {
    g = buildGem(n)
    GEMS.set(n, g)
  }
  return g
}

export function facetPath(pts: readonly Pt[]): string {
  return `M${pts.map((p) => `${p[0]} ${p[1]}`).join('L')}Z`
}

/** 가운데(cx, cy)에서 deg 방향으로 뻗는 빛살 삼각형 */
export function rayPath(deg: number, len: number, halfDeg: number, cx = 32, cy = 34): string {
  const p = (d: number): Pt => [r2(cx + len * Math.cos(rad(d))), r2(cy + len * Math.sin(rad(d)))]
  const [a, b] = [p(deg - halfDeg), p(deg + halfDeg)]
  return `M${cx} ${cy}L${a[0]} ${a[1]}L${b[0]} ${b[1]}Z`
}

/** 그림 크기별 디테일. 16px 근처에서는 빛, 빛살, 반사광을 빼서 윤곽과 큰 면만 남긴다 */
export type Detail = 'min' | 'mid' | 'full'
export function tierIconDetail(size: number): Detail {
  if (size <= 22) return 'min'
  if (size <= 40) return 'mid'
  return 'full'
}

/** 바깥 빛의 세기(0이면 없음). 원석(브론즈, 실버)은 빛나지 않고 위로 갈수록 강해진다 */
export function tierAura(tier: TierName | null): number {
  return tierLook(tier).glow
}

/** 위 티어만 움직인다. 마스터, 챌린저는 빛줄기, 반짝임, 빛 숨쉬기 모두. 다이아는 정지(덜 번쩍이게) */
export function tierMotion(tier: TierName | null): { sweep: boolean; sparkles: boolean; pulse: boolean } {
  if (tier === 'MASTER' || tier === 'CHALLENGER') return { sweep: true, sparkles: true, pulse: true }
  return { sweep: false, sparkles: false, pulse: false }
}

/** 실제로 움직일지: 요청이 있고, 움직임 줄이기가 아니고, 티어가 위쪽이고, 너무 작지 않을 때 */
export function tierIconAnimates(tier: TierName | null, size: number, animated: boolean, allowMotion: boolean) {
  const m = tierMotion(tier)
  const on = animated && allowMotion && tierIconDetail(size) !== 'min'
  return { sweep: on && m.sweep, sparkles: on && m.sparkles && size >= 28, pulse: on && m.pulse }
}

/** 마스터, 챌린저 둘레에 흩어지는 반짝임 */
export const SPARKLES: readonly { at: Pt; r: number; delay: number }[] = [
  { at: [7, 13], r: 3.6, delay: 0 },
  { at: [58, 30], r: 3.2, delay: 0.7 },
  { at: [53, 7], r: 2.8, delay: 1.4 },
  { at: [5, 36], r: 2.6, delay: 2.1 },
  { at: [57, 52], r: 2.4, delay: 2.8 },
  { at: [10, 56], r: 2.2, delay: 3.3 },
]

/** 네 갈래 반짝이 별 경로 */
export function starPath(x: number, y: number, r: number): string {
  const k = r * 0.22
  return `M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`
}
