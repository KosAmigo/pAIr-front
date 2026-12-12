import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Coins, Loader2, Sparkles } from 'lucide-react'
import { api, ApiError, type ReportAskCitation, type ReportAskResponse } from '../../api'
import { useCredits } from '../../data/credits'
import { useCreditGate } from '../../data/useCreditGate'
import { CreditCost, CreditShortNote, costHint } from '../CreditCost'
import { Button, ButtonLink } from '../ui'

const MAX = 500
const EXAMPLES = ['V3는 왜 0점이에요?', '가장 많이 깎인 이유는?', '다음에 무엇부터 고치면 좋을까요?']
const SOURCE_LABEL: Record<string, string> = { scores: '채점 결과', task: '과제' }

type Entry = { id: number; question: string; result: ReportAskResponse | null; error: string | null; shortage: boolean }

function Citation({ c }: { c: ReportAskCitation }) {
  return (
    <blockquote className="rounded-sm border-l-2 border-info bg-panel-raised/60 px-3 py-2">
      <span className="rounded-sm bg-info/12 px-1.5 text-[12px] font-semibold text-info">{SOURCE_LABEL[c.source] ?? c.source}</span>
      <p className="mt-1 text-[14px] leading-6 whitespace-pre-wrap text-text-muted">{c.quote}</p>
    </blockquote>
  )
}

function Answer({ e }: { e: Entry }) {
  const r = e.result
  return (
    <li className="space-y-2">
      <p className="ml-auto w-fit max-w-[90%] rounded-md bg-brand-dim px-3 py-2 text-[15px] leading-6 break-words whitespace-pre-wrap text-text">
        {e.question}
      </p>
      {e.error && (
        <div className="rounded-md border border-alert/40 bg-alert/10 px-3 py-2 text-[15px] leading-6 text-alert">
          <p>{e.error}</p>
          {e.shortage && (
            <ButtonLink to="/credits" variant="secondary" size="sm" className="mt-2">
              <Coins size={16} aria-hidden /> 충전하러 가기
            </ButtonLink>
          )}
        </div>
      )}
      {r?.status === 'ANSWERED' && (
        <div className="rounded-md border border-line bg-panel-raised/40 px-3 py-2">
          <p className="text-[15px] leading-6 whitespace-pre-wrap text-text">{r.answer}</p>
          {r.citations.length > 0 && (
            <div className="mt-2 space-y-1.5">
              <span className="label">근거</span>
              {r.citations.map((c, i) => (
                <Citation key={i} c={c} />
              ))}
            </div>
          )}
        </div>
      )}
      {r?.status === 'NO_EVIDENCE' && (
        <p className="rounded-md border border-line bg-panel-raised/40 px-3 py-2 text-[15px] leading-6 text-text-muted">
          리포트에 근거가 없습니다. 리포트에 나오는 내용으로 다시 물어봐 주세요.
        </p>
      )}
      {r?.status === 'FAILED' && (
        <p className="rounded-md border border-alert/40 bg-alert/10 px-3 py-2 text-[15px] leading-6 text-alert">
          답을 만들지 못했습니다. 잠시 뒤 다시 시도해 주세요.
          {r.creditsCharged === 0 && ' 차감된 크레딧은 없습니다(돌려드렸습니다).'}
        </p>
      )}
    </li>
  )
}

/**
 * 리포트에 질문하기의 안쪽(안내, 예시 칩, 대화, 입력). 껍데기(옆 패널)는 ReportAskDrawer 가 맡고, 닫았다 열어도 질문과 답이 남도록 늘 마운트된 채로 쓴다.
 * creditCost 가 숫자면 응시자 모드(질문마다 크레딧 차감), null 이면 무료. 질문과 답은 이 화면 안에서만 쌓는다.
 * 서버가 404 로 기능이 꺼져 있다고 알리면 onUnavailable 을 불러 껍데기까지 숨기게 한다
 */
export function ReportAskPanel({
  attemptId,
  creditCost,
  onUnavailable,
}: {
  attemptId: string
  creditCost: number | null
  onUnavailable: () => void
}) {
  const { refresh: refreshCredits } = useCredits()
  const [text, setText] = useState('')
  const [entries, setEntries] = useState<Entry[]>([])
  const nextId = useRef(1)
  const scrollRef = useRef<HTMLDivElement>(null)
  const gate = useCreditGate()
  const cost = gate.applies ? creditCost : null
  const paid = cost != null
  const short = cost != null && gate.balance != null && gate.balance < cost

  const ask = useMutation({
    mutationFn: (question: string) => api.reportAsk(attemptId, question),
    onSuccess: (result, question) => {
      setEntries((l) => [...l, { id: nextId.current++, question, result, error: null, shortage: false }])
      if (paid) void refreshCredits()
    },
    onError: (e, question) => {
      const err = e as ApiError
      if (err.status === 404) return onUnavailable()
      // REPORT_ASK_BUSY: 서버가 동시에 답하는 질문 수가 찼다. 크레딧을 깎기 전에 막으므로 그 점을 알려 준다
      const busy = (err.body as { code?: unknown } | undefined)?.code === 'REPORT_ASK_BUSY'
      const message = busy
        ? '지금 질문이 몰려 있습니다. 크레딧은 빠지지 않았으니 10초쯤 뒤 다시 해 주세요.'
        : err.status === 429
          ? '질문이 많습니다. 잠시 뒤 다시 해 주세요.'
          : err.message
      setEntries((l) => [...l, { id: nextId.current++, question, result: null, error: message, shortage: err.status === 402 }])
    },
  })

  // 새 질문이나 답이 생기면 대화 맨 아래로 내린다
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTo({ top: el.scrollHeight })
  }, [entries.length, ask.isPending])

  const trimmed = text.trim()
  const canSend = trimmed.length > 0 && text.length <= MAX && !ask.isPending && !short
  const send = () => {
    if (!canSend) return
    setText('')
    ask.mutate(trimmed)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      send()
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <p className="text-[14px] leading-6 text-pretty text-text-muted">리포트에 적힌 근거로만 답합니다. 근거가 없으면 없다고 답합니다.</p>
        <ul aria-live="polite" aria-label="질문과 답" className="mt-3 space-y-4 empty:hidden">
          {entries.map((e) => (
            <Answer key={e.id} e={e} />
          ))}
          {ask.isPending && (
            <li className="flex items-center gap-2 text-[14px] text-text-muted">
              <Loader2 size={16} className="animate-spin text-brand motion-reduce:animate-none" aria-hidden /> 리포트를 읽고 답하는 중
            </li>
          )}
        </ul>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {EXAMPLES.map((q) => (
            <button
              key={q}
              type="button"
              disabled={ask.isPending}
              onClick={() => setText(q)}
              className="h-8 rounded-full bg-panel-raised px-3 text-[13px] font-medium text-text-muted transition-colors hover:text-text disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      </div>
      <div className="border-t border-line px-4 pt-3 pb-4">
        <label htmlFor="report-ask-input" className="sr-only">
          리포트에 할 질문
        </label>
        <textarea
          id="report-ask-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          rows={3}
          maxLength={MAX}
          disabled={ask.isPending}
          placeholder="궁금한 점을 적어 주세요. Enter로 보내고, Shift+Enter로 줄을 바꿉니다."
          className="w-full resize-none rounded-md border border-line bg-bg px-3 py-2 text-[15px] leading-6 text-text outline-none focus:border-brand disabled:opacity-60"
        />
        {short && <CreditShortNote className="mt-2" />}
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="tnum text-[13px] text-text-faint" aria-label={`${text.length}자, 최대 ${MAX}자`}>
            {text.length} / {MAX}
          </span>
          <Button
            variant="primary"
            disabled={!canSend}
            onClick={send}
            aria-label={cost != null ? `질문하기, ${costHint(cost, cost)}` : undefined}
            title={cost != null ? costHint(cost, cost) : undefined}
          >
            <Sparkles size={18} aria-hidden /> 질문하기
            {cost != null && <CreditCost cost={cost} short={short} />}
          </Button>
        </div>
      </div>
    </div>
  )
}
