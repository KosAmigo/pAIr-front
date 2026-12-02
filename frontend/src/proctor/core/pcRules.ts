// 노트북 정면 캠: 얼굴 수, 고개 방향, 시선, 몸통 위치로 이상 여부를 판정한다.
// 모든 값은 시작 시 보정(calibration)한 "정면 자세" 기준의 차이로 비교한다.
import type { RuleSpec } from './RuleEngine.ts'
import { angleDiff, median } from './stats.ts'

export interface Shoulders {
  /** 어깨 중심 (0~1 정규화 좌표) */
  cx: number
  cy: number
  /** 어깨 너비 (0~1) */
  width: number
}

export interface PcFeatures {
  faceCount: number
  /** 고개 좌우 회전 (도) */
  yaw?: number
  /** 고개 상하 (도) */
  pitch?: number
  /** 시선 좌우: +는 응시자 기준 오른쪽 (-1~1) */
  gazeX?: number
  /** 시선 상하: +는 아래 (-1~1) */
  gazeY?: number
  /** 눈 감김 정도 (0~1). 깜빡이는 동안엔 시선을 판정하지 않는다 */
  blink?: number
  shoulders?: Shoulders | null
  /** 얼굴 랜드마크의 세로 범위 (0~1 프레임 비율). 카메라와의 거리(크기) 기준이다. 고개 좌우 회전에는 폭보다 덜 변해서 높이를 쓴다 */
  faceHeight?: number
}

export interface PcBaseline {
  yaw: number
  pitch: number
  gazeX: number
  gazeY: number
  shoulders: Shoulders | null
  /** 보정 때 얼굴 높이(0~1). 어깨 폭의 크기 기준. 없으면 몸돌림은 판정하지 않는다 */
  faceHeight?: number | null
}

export const PC_THRESHOLDS = {
  yawDeg: 25,
  pitchUpDeg: 20,
  pitchDownDeg: 25,
  gazeX: 0.45,
  gazeDown: 0.45,
  blinkIgnore: 0.5,
  torsoShift: 0.12,
  torsoWidthMin: 0.72,
  torsoWidthMax: 1.35,
}
export type PcThresholds = typeof PC_THRESHOLDS

export const PC_RULES: RuleSpec[] = [
  { kind: 'no_face', message: '얼굴이 화면에 보이지 않습니다', durationMs: 2000, cooldownMs: 8000 },
  { kind: 'multi_face', message: '여러 사람이 감지되었습니다', durationMs: 1000, cooldownMs: 8000 },
  { kind: 'head_turn', message: '고개를 화면 밖으로 돌렸습니다', durationMs: 1500, cooldownMs: 6000 },
  { kind: 'head_down', message: '고개를 오래 숙이고 있습니다', durationMs: 5000, cooldownMs: 10000 },
  { kind: 'gaze_away', message: '시선이 화면 밖을 향하고 있습니다', durationMs: 5000, cooldownMs: 6000 },
  { kind: 'torso_shift', message: '자리에서 크게 움직였습니다', durationMs: 2000, cooldownMs: 8000 },
  { kind: 'torso_turn', message: '몸을 크게 돌렸습니다', durationMs: 2000, cooldownMs: 8000 },
]

/**
 * 회차 종류별 기준값. 'coding'(개발·코딩 과제)은 키보드를 내려다보는 일이 흔해 head_down 오탐이 많다는 문제를 풀기 위한 자리다.
 * 숫자는 FalsePositiveLab(/proctor/lab)으로 조건별 오탐률을 잰 뒤에만 고친다. 측정 전인 지금은 기본값과 같다.
 * 측정 방법: 아래 coding 값을 고치면 기준값 버전(thresholdsVersion)이 바뀌므로, 같은 조건으로 N분씩 앉아 전후를 비교한다.
 */
export type PcProfileName = 'default' | 'coding'

export interface PcProfile {
  thresholds: PcThresholds
  rules: RuleSpec[]
}

export const PC_PROFILES: Record<PcProfileName, PcProfile> = {
  default: { thresholds: PC_THRESHOLDS, rules: PC_RULES },
  // TODO(측정 후): head_down durationMs·pitchDownDeg 를 FalsePositiveLab 결과로 정한다. 근거 없이 바꾸지 않는다.
  coding: { thresholds: { ...PC_THRESHOLDS }, rules: PC_RULES.map((r) => ({ ...r })) },
}

export function pcProfile(name: PcProfileName | undefined): PcProfile {
  return PC_PROFILES[name ?? 'default']
}

/**
 * 몸돌림 비율: (어깨 폭 / 얼굴 높이)를 보정 때 값으로 나눈 비율.
 * 카메라에 가까워지거나 멀어지면 어깨와 얼굴이 같은 배율로 변해 1 에 머물고, 몸을 돌려 어깨만 좁아질 때만 1 에서 벗어난다.
 * 크기 기준(얼굴 높이)이 보정이나 지금 프레임에 없으면 null (이때는 몸돌림을 판정하지 않는다). 서버(webcam.py)와 같은 식이다.
 */
export function torsoRatio(f: PcFeatures, b: PcBaseline): number | null {
  if (!f.shoulders || !b.shoulders || !f.faceHeight || !b.faceHeight || b.shoulders.width <= 0) return null
  return f.shoulders.width / f.faceHeight / (b.shoulders.width / b.faceHeight)
}

export function pcConditions(f: PcFeatures, b: PcBaseline, t: PcThresholds = PC_THRESHOLDS): Record<string, boolean> {
  const c: Record<string, boolean> = {
    no_face: f.faceCount === 0,
    multi_face: f.faceCount > 1,
  }
  if (f.faceCount >= 1 && f.yaw !== undefined && f.pitch !== undefined) {
    const dYaw = angleDiff(f.yaw, b.yaw)
    const dPitch = angleDiff(f.pitch, b.pitch)
    // pitch: +는 고개를 숙인 방향 (headPose.ts 참고)
    c.head_turn = Math.abs(dYaw) > t.yawDeg || dPitch < -t.pitchUpDeg
    c.head_down = dPitch > t.pitchDownDeg
  }
  const eyesOpen = (f.blink ?? 0) < t.blinkIgnore
  if (f.faceCount >= 1 && eyesOpen && f.gazeX !== undefined && f.gazeY !== undefined) {
    // 고개를 이미 돌린 경우는 head_turn이 잡으므로 시선만 따로 본다
    c.gaze_away = Math.abs(f.gazeX - b.gazeX) > t.gazeX || f.gazeY - b.gazeY > t.gazeDown
  }
  if (b.shoulders) {
    if (!f.shoulders) {
      c.torso_shift = true
    } else {
      const shift = Math.hypot(f.shoulders.cx - b.shoulders.cx, f.shoulders.cy - b.shoulders.cy)
      c.torso_shift = shift > t.torsoShift
      // 몸돌림은 얼굴 크기로 정규화한 어깨 폭 비율로만 본다(거리 변화는 무시). 얼굴 기준이 없으면 판정하지 않는다
      const ratio = torsoRatio(f, b)
      if (ratio !== null) c.torso_turn = ratio < t.torsoWidthMin || ratio > t.torsoWidthMax
    }
  }
  return c
}

/** 보정 구간에 모은 샘플의 중앙값으로 기준 자세를 만든다. 얼굴이 충분히 안 잡히면 null */
export function buildPcBaseline(samples: PcFeatures[]): PcBaseline | null {
  const faces = samples.filter((s) => s.faceCount === 1 && s.yaw !== undefined)
  if (faces.length < Math.max(5, samples.length * 0.6)) return null
  const sh = samples.map((s) => s.shoulders).filter((s): s is Shoulders => !!s)
  const heights = faces.map((s) => s.faceHeight).filter((h): h is number => h !== undefined && h > 0)
  return {
    faceHeight: heights.length ? median(heights) : null,
    yaw: median(faces.map((s) => s.yaw!)),
    pitch: median(faces.map((s) => s.pitch!)),
    gazeX: median(faces.map((s) => s.gazeX ?? 0)),
    gazeY: median(faces.map((s) => s.gazeY ?? 0)),
    shoulders:
      sh.length >= samples.length * 0.5
        ? { cx: median(sh.map((s) => s.cx)), cy: median(sh.map((s) => s.cy)), width: median(sh.map((s) => s.width)) }
        : null,
  }
}
