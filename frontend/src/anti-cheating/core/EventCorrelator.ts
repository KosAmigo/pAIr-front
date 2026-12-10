import type { BrowserSignal, SignalType, Violation } from './types.ts'

export type CorrelationResult = { violation: Violation; isNew: boolean }

function createId() {
  const c = globalThis.crypto
  if (typeof c?.randomUUID === 'function') return c.randomUUID()
  // randomUUID 가 없는 환경: 암호학적 난수로 채운다(식별용이라 형식은 자유)
  return `${Date.now().toString(36)}-${Array.from(c.getRandomValues(new Uint32Array(2)), (n) => n.toString(36)).join('')}`
}

export class EventCorrelator {
  private current: Violation | null = null

  record(sessionId: string, type: SignalType, occurredAt = new Date().toISOString()): CorrelationResult {
    const signal: BrowserSignal = { signalId: createId(), type, occurredAt }
    if (!this.current || this.current.sessionId !== sessionId) {
      this.current = { violationId: createId(), sessionId, occurredAt, signals: [signal] }
      return { violation: this.current, isNew: true }
    }
    this.current = { ...this.current, signals: [...this.current.signals, signal] }
    return { violation: this.current, isNew: false }
  }

  close() {
    this.current = null
  }

  get activeViolation() {
    return this.current
  }
}
