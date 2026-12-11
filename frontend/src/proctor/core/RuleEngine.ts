// "이상 상태가 일정 시간 이상 이어지면 사건으로 기록" 규칙 엔진.
// 한 프레임 튀는 오탐을 막기 위해 durationMs 동안 계속 참이어야 사건을 열고, 감지가 잠깐(graceMs) 끊기는 건 같은 구간으로 본다.
// 이상 구간 하나 = 사건 하나: 열 때(open) 한 번, 이어지는 동안 UPDATE_EVERY_MS 마다 길이(update), 정상으로 돌아오면 최종 길이(close)를 낸다.
// 같은 사건이 쿨다운마다 다시 경고되던 방식(12초 자리 비움 → 경고 2건)을 대신한다. 서버 추론 경로와 같은 모양이다.

export interface RuleSpec {
  kind: string
  message: string
  /** 이 시간 이상 지속되어야 사건을 연다 */
  durationMs: number
  /** 한 사건이 닫힌 뒤 같은 규칙의 다음 사건을 열기까지 최소 간격 (깜빡이듯 반복되는 이상을 줄인다) */
  cooldownMs: number
  /** 이 시간 이내로 끊긴 건 같은 구간으로 이어 붙임 */
  graceMs?: number
}

export type FiredPhase = 'open' | 'update' | 'close'

export interface Fired {
  kind: string
  message: string
  phase: FiredPhase
  /** 이상 구간이 시작된 시각. 같은 사건의 open·update·close 가 같은 값을 가진다 */
  startedAt: number
  ts: number
  /** 지금까지(close 면 최종) 이어진 길이 */
  durationMs: number
}

const DEFAULT_GRACE_MS = 400
/** 진행 중 사건의 길이를 서버에 다시 알리는 간격. 닫힘을 못 보내고 창이 닫혀도 길이가 이만큼까지는 남는다 */
export const UPDATE_EVERY_MS = 10_000

export class SustainedRule {
  private since: number | null = null
  private lastTrue = Number.NEGATIVE_INFINITY
  /** 이번 구간에서 사건을 열었는지, 마지막으로 길이를 알린 시각 */
  private openedAt: number | null = null
  private lastReported = Number.NEGATIVE_INFINITY
  private lastClosed = Number.NEGATIVE_INFINITY

  readonly spec: RuleSpec

  constructor(spec: RuleSpec) {
    this.spec = spec
  }

  /** 현재 이상 구간이 이어진 시간 (없으면 0) */
  heldMs(now: number): number {
    return this.since === null ? 0 : now - this.since
  }

  /** 사건이 열려 있는지 (예고 단계와 구분) */
  isOpen(): boolean {
    return this.openedAt !== null
  }

  update(active: boolean, now: number): Fired | null {
    const grace = this.spec.graceMs ?? DEFAULT_GRACE_MS
    if (!active) {
      if (this.since === null || now - this.lastTrue <= grace) return null
      const closed = this.openedAt === null ? null : this.fire('close', this.lastTrue)
      if (closed) this.lastClosed = this.lastTrue
      this.since = null
      this.openedAt = null
      return closed
    }
    if (this.since === null) this.since = now
    this.lastTrue = now
    const held = now - this.since
    if (this.openedAt === null) {
      if (held < this.spec.durationMs || now - this.lastClosed < this.spec.cooldownMs) return null
      this.openedAt = now
      this.lastReported = now
      return this.fire('open', now)
    }
    if (now - this.lastReported < UPDATE_EVERY_MS) return null
    this.lastReported = now
    return this.fire('update', now)
  }

  private fire(phase: FiredPhase, ts: number): Fired {
    const since = this.since as number
    return { kind: this.spec.kind, message: this.spec.message, phase, startedAt: since, ts, durationMs: ts - since }
  }

  reset() {
    this.since = null
    this.lastTrue = Number.NEGATIVE_INFINITY
    this.openedAt = null
    this.lastReported = Number.NEGATIVE_INFINITY
    this.lastClosed = Number.NEGATIVE_INFINITY
  }
}

export class RuleEngine {
  private readonly rules: Map<string, SustainedRule>

  constructor(specs: RuleSpec[]) {
    this.rules = new Map(specs.map((s) => [s.kind, new SustainedRule(s)]))
  }

  /** conditions에 없는 규칙은 "정상"으로 본다. */
  evaluate(conditions: Record<string, boolean>, now: number): Fired[] {
    const fired: Fired[] = []
    for (const [kind, rule] of this.rules) {
      const f = rule.update(conditions[kind] === true, now)
      if (f) fired.push(f)
    }
    return fired
  }

  /** UI용: 현재 진행 중인 이상 구간들. recording 이 거짓이면 아직 기록 전(예고 단계)이다 */
  active(now: number): { kind: string; message: string; heldMs: number; durationMs: number; recording: boolean }[] {
    const out = []
    for (const rule of this.rules.values()) {
      const heldMs = rule.heldMs(now)
      if (heldMs > 0)
        out.push({ kind: rule.spec.kind, message: rule.spec.message, heldMs, durationMs: rule.spec.durationMs, recording: rule.isOpen() })
    }
    return out
  }

  reset() {
    for (const r of this.rules.values()) r.reset()
  }
}
