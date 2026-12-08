// 챌린저 티어 크리스탈 왕관의 모양 계산. 그림은 components/TierCrown.tsx 가 그린다(64x64 좌표).
// 위에서 살짝 내려다본 원통형 왕관: 뒤쪽 뿔 3개, 안쪽, 앞쪽 띠, 앞쪽 뿔 5개 순서로 겹친다.
import { SHADES, type Pt, type Shade } from './tierGem.ts'

const r2 = (n: number) => Math.round(n * 100) / 100
const rad = (d: number) => (d * Math.PI) / 180

/** 타원 위의 점. 각도 0=오른쪽, 90=앞쪽(아래) */
function ellipse(cx: number, cy: number, rx: number, ry: number) {
  return (deg: number): Pt => [r2(cx + rx * Math.cos(rad(deg))), r2(cy + ry * Math.sin(rad(deg)))]
}
const arc = (f: (d: number) => Pt, from: number, to: number, n = 24): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => f(from + ((to - from) * i) / n))

// 세로 위치는 뒤쪽 뿔 끝부터 띠 아래까지의 가운데가 64칸 가운데에 오게 맞춘 값(광학 정렬)
export const CROWN_TOP = ellipse(32, 34, 23, 6.5)
export const CROWN_BOTTOM = ellipse(32, 47, 20.5, 5.5)
export const CROWN_MID = ellipse(32, 41, 22, 6.2)

/** 원통에 빛이 왼쪽에서 오므로 왼쪽(180도 근처)이 밝고 오른쪽이 어둡다 */
function shadeAt(deg: number, offset = 0): Shade {
  const i = Math.round((Math.cos(rad(deg)) + 1) * 1.6) + offset
  return SHADES[Math.max(0, Math.min(SHADES.length - 1, i))]
}

export type Spike = { left: Pt[]; right: Pt[]; outline: Pt[]; tip: Pt; leftShade: Shade; rightShade: Shade }

function spike(deg: number, height: number, halfDeg: number, back: boolean): Spike {
  const L = CROWN_TOP(deg + halfDeg)
  const R = CROWN_TOP(deg - halfDeg)
  const B = CROWN_TOP(deg)
  const T: Pt = [B[0], r2(B[1] - height)]
  return {
    left: [L, T, B],
    right: [T, R, B],
    outline: [L, T, R, B],
    tip: T,
    leftShade: back ? 'dark' : shadeAt(deg),
    rightShade: back ? 'deep' : shadeAt(deg, 1),
  }
}

/** 뒤쪽 뿔(안쪽 너머로 보이는 것) */
export const BACK_SPIKES: Spike[] = [
  [-130, 13, 12],
  [-90, 15, 12],
  [-50, 13, 12],
].map(([d, h, w]) => spike(d, h, w, true))
/** 앞쪽 뿔. 가운데가 가장 높다 */
export const FRONT_SPIKES: Spike[] = [
  [162, 15, 12],
  [127, 20, 14],
  [90, 26, 15],
  [53, 20, 14],
  [18, 15, 12],
].map(([d, h, w]) => spike(d, h, w, false))

/** 앞쪽 띠: 위 타원 앞 절반 + 아래 타원 앞 절반 */
export const BAND_FRONT: Pt[] = [...arc(CROWN_TOP, 180, 0), ...arc(CROWN_BOTTOM, 0, 180)]
/** 왕관 안쪽(위 타원 전체) */
export const CROWN_INSIDE: Pt[] = arc(CROWN_TOP, 0, 360, 36)
/** 띠 윗선 반사광 */
export const BAND_RIM: Pt[] = arc(CROWN_TOP, 175, 5)
/** 띠 아랫선 그림자 */
export const BAND_FOOT: Pt[] = arc(CROWN_BOTTOM, 170, 10).map(([x, y]) => [x, r2(y - 1.3)] as Pt)

/** 띠에 박힌 둥근 보석: 위치, 반지름, 옆으로 갈수록 좁아지는 가로 반지름 */
export const BAND_STONES: { at: Pt; r: number; rx: number }[] = [
  [130, 2.2],
  [50, 2.2],
  [160, 1.5],
  [20, 1.5],
].map(([d, r]) => ({
  at: CROWN_MID(d),
  r,
  rx: r2(r * Math.max(0.55, Math.sin(rad(d)))),
}))
/** 띠 가운데 마름모 보석의 중심 */
export const BAND_CENTER: Pt = CROWN_MID(90)

/** 바깥 빛살 방향(도)과 길이. 마스터보다 많고 길다 */
export const CROWN_RAYS: { deg: number; len: number; half: number }[] = [
  -90, -72, -54, -36, -18, 0, -108, -126, -144, -162, 180, 22, 158,
].map((deg, i) => ({ deg, len: i % 2 ? 27 : 33, half: i % 2 ? 2.6 : 4 }))
