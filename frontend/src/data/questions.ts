import { call } from '../api.ts'
import { RETRY_DELAYS, withRetry } from '../lib/saveRetry.ts'

export type QuestionType = 'SINGLE' | 'MULTI' | 'SHORT'

export type Choice = { id: number; seq: number; content: string }

export type Answer = { choiceIds: number[] } | { text: string }

export type Question = {
  id: number
  seq: number
  type: QuestionType
  content: string
  points: number
  choices: Choice[]
  answer: Answer | null
}

export type QuestionResultItem = {
  seq: number
  type: QuestionType
  content: string
  points: number
  score: number
  yourAnswer: string | null
  correctAnswer: string | null
  correct: boolean
}

export type QuestionResults = { score: number; max: number; items: QuestionResultItem[] }

export const SHORT_MAX_CHARS = 200
export const TEXT_DEBOUNCE_MS = 800

export const questionTypeLabel: Record<QuestionType, string> = { SINGLE: '객관식', MULTI: '복수 선택', SHORT: '단답형' }

const enc = encodeURIComponent

export const questionsApi = {
  list: (attemptId: string) => call<Question[]>('GET', `/api/attempts/${enc(attemptId)}/questions`),
  save: (attemptId: string, questionId: number, answer: Answer) =>
    call<unknown>('PUT', `/api/attempts/${enc(attemptId)}/questions/${questionId}/answer`, answer),
}

export function isAnswered(a: Answer | null | undefined): boolean {
  if (!a) return false
  return 'choiceIds' in a ? a.choiceIds.length > 0 : a.text.trim().length > 0
}

export function answeredCount(questions: Question[]): number {
  return questions.filter((q) => isAnswered(q.answer)).length
}

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

/** 저장 실패를 쉬운 말로. 409 는 제출 후라 더는 못 고친다는 뜻이라 따로 처리한다 */
export function saveErrorMessage(e: unknown): string {
  const status = (e as { status?: number }).status
  if (status === 403) return '내 응시가 아니라서 저장할 수 없습니다.'
  if (status === 400) return '답 형식이 올바르지 않습니다.'
  return '저장하지 못했습니다. 다시 시도해 주세요.'
}

/** 보낼 답이 남았거나 보내다 실패한 문항 수 */
export function unsavedCount(slots: { timer: unknown; pending: Answer | null; failed: Answer | null }[]): number {
  return slots.filter((s) => s.timer || s.pending || s.failed).length
}

export type AnswerSaverOptions = {
  save: (questionId: number, answer: Answer) => Promise<unknown>
  onState: (questionId: number, state: SaveState, error?: string) => void
  onLocked: () => void
  /** 저장 안 된 답이 생겼을 때(브라우저 사본에 보관) */
  onDirty?: (questionId: number, answer: Answer) => void
  /** 서버에 저장됐거나 잠겨서 더 보낼 필요가 없을 때(브라우저 사본에서 제거) */
  onClean?: (questionId: number) => void
  debounceMs?: number
  /** 실패한 저장을 자동으로 다시 시도하기까지 기다리는 시간(ms). 기본 1, 2, 4초 */
  retryDelays?: number[]
  sleep?: (ms: number) => Promise<void>
}

export function createAnswerSaver(opts: AnswerSaverOptions) {
  const wait = opts.debounceMs ?? TEXT_DEBOUNCE_MS
  const autoDelays = opts.retryDelays ?? RETRY_DELAYS
  type Slot = { timer: ReturnType<typeof setTimeout> | null; pending: Answer | null; failed: Answer | null; running: Promise<void> | null }
  const slots = new Map<number, Slot>()
  const slot = (id: number): Slot => {
    let s = slots.get(id)
    if (!s) slots.set(id, (s = { timer: null, pending: null, failed: null, running: null }))
    return s
  }

  const run = (id: number, delays: number[] = autoDelays): Promise<void> => {
    const s = slot(id)
    if (s.running) return s.running
    if (!s.pending) return Promise.resolve()
    const p = send(id, delays).finally(() => {
      s.running = null
    })
    s.running = p
    return p
  }

  const send = async (id: number, delays: number[]) => {
    const s = slot(id)
    while (s.pending && !s.timer) {
      const answer: Answer = s.pending
      s.pending = null
      opts.onState(id, 'saving')
      try {
        await withRetry(() => opts.save(id, answer), delays, opts.sleep)
        s.failed = null
        if (!s.pending && !s.timer) {
          opts.onClean?.(id)
          opts.onState(id, 'saved')
        }
      } catch (e) {
        if ((e as { status?: number }).status === 409) {
          s.pending = null
          s.failed = null
          opts.onClean?.(id)
          opts.onLocked()
        } else if (!s.pending && !s.timer) {
          s.failed = answer
          opts.onState(id, 'error', saveErrorMessage(e))
        }
      }
    }
  }

  const queue = (id: number, answer: Answer, delay: number) => {
    const s = slot(id)
    if (s.timer) clearTimeout(s.timer)
    s.pending = answer
    s.failed = null
    opts.onDirty?.(id, answer)
    if (delay <= 0) {
      s.timer = null
      void run(id)
      return
    }
    s.timer = setTimeout(() => {
      s.timer = null
      void run(id)
    }, delay)
  }

  return {
    choose(id: number, choiceIds: number[]) {
      queue(id, { choiceIds }, 0)
    },
    type(id: number, text: string) {
      queue(id, { text }, wait)
    },
    /** 화면을 다시 열었을 때 브라우저 사본에서 되살린 답을 서버로 보낸다 */
    restore(id: number, answer: Answer) {
      queue(id, answer, 0)
    },
    retry(id: number) {
      const s = slot(id)
      if (!s.failed) return
      queue(id, s.failed, 0)
    },
    /**
     * 기다리는 답과 실패한 답을 모두 한 번씩 다시 보낸다(제출 전). 이미 보내는 중인 답은 자동 재시도가 끝날 때까지 기다린다.
     * 끝난 뒤에도 서버에 못 보낸 답의 문항 수를 돌려준다.
     */
    async flush(): Promise<number> {
      const all: Promise<void>[] = []
      for (const [id, s] of slots) {
        if (s.timer) {
          clearTimeout(s.timer)
          s.timer = null
        }
        if (s.failed && !s.pending) {
          s.pending = s.failed
          s.failed = null
        }
        all.push(run(id, []))
      }
      await Promise.all(all)
      if ([...slots.values()].some((s) => s.pending)) return this.flush()
      return unsavedCount([...slots.values()])
    },
    /** 아직 서버에 못 보낸 답이 있는 문항 수 */
    unsaved(): number {
      return unsavedCount([...slots.values()])
    },
    dispose() {
      void this.flush()
    },
  }
}
