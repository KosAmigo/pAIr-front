import { Loader2 } from 'lucide-react'
import type { FollowUpKind, FollowUpMeta } from '../../api'
import { cx } from '../../components/cx'
import { Button } from '../../components/ui'

const KIND_LABEL: Record<FollowUpKind, string> = { DECISION: '결정', CHECK: '확인', LIMIT: '한계' }

// 답변 상태는 부모가 가진다(아래 참고 패널에서 "#T03" 같은 턴 번호를 답변에 넣을 수 있게).
// meta 는 questions 와 같은 순서. 없거나 null 이면 질문만 보인다. loading 이면 질문을 만드는 중(최대 8초)이다.
export function FollowUp({
  questions,
  meta = [],
  loading = false,
  i,
  onIndex,
  answers,
  onAnswers,
  busy,
  error,
  onDone,
}: {
  questions: string[]
  meta?: (FollowUpMeta | null)[]
  loading?: boolean
  i: number
  onIndex: (i: number) => void
  answers: string[]
  onAnswers: (a: string[]) => void
  busy: boolean
  error: string | null
  onDone: (a: string[]) => void
}) {
  const last = i === questions.length - 1
  const m = meta[i] ?? null
  const quote = m?.quote?.trim() || null
  return (
    <section className="flex h-full min-h-0 flex-col bg-panel" aria-busy={loading}>
      <header className="flex h-10 shrink-0 items-center gap-3 border-b border-line px-4">
        <span className="label">FOLLOW-UP</span>
        <span className="text-[16px] font-semibold">후속 질문</span>
        <span className="tnum ml-auto font-mono text-[13px] text-text-muted">
          {loading ? '질문 준비 중' : `${i + 1} / ${questions.length}`}
        </span>
      </header>
      <div className="flex gap-1 px-4 pt-3" aria-hidden>
        {(loading ? [0, 1, 2] : questions).map((_, j) => (
          <span key={j} className={cx('h-0.5 flex-1 rounded-full', !loading && j <= i ? 'bg-brand' : 'bg-line')} />
        ))}
      </div>
      <div key={loading ? 'loading' : i} className="fade-in flex min-h-0 flex-1 flex-col px-6 pt-4 pb-4">
        {loading ? (
          <div role="status" className="flex flex-col gap-2">
            <span className="flex items-center gap-2 text-[15px] font-semibold text-text-muted">
              <Loader2 size={16} className="animate-spin" aria-hidden />내 풀이 기록에서 질문을 만들고 있어요
            </span>
            <span className="h-5 w-4/5 animate-pulse rounded bg-line" aria-hidden />
            <span className="h-5 w-3/5 animate-pulse rounded bg-line" aria-hidden />
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <span className="label">QUESTION {String(i + 1).padStart(2, '0')}</span>
              {m && (
                <span
                  className="rounded border border-line-strong px-1.5 text-[12px] leading-5 font-semibold text-text-muted"
                  data-testid="followup-kind"
                >
                  {KIND_LABEL[m.kind]}
                </span>
              )}
            </div>
            {m && m.turn != null && (
              <figure className="mt-2 mb-0" data-testid="followup-quote">
                <figcaption className="text-[13px] font-semibold text-text-muted">
                  <span className="tnum font-mono">#T{m.turn}</span>에서 나눈 대화
                </figcaption>
                {quote && (
                  <blockquote
                    className="mt-1 flex gap-2 rounded-md border-l-2 border-line-strong bg-panel-sunken px-3 py-2 text-[14px] leading-6 text-text-muted"
                    title={quote}
                  >
                    <span
                      className="mt-0.5 h-5 shrink-0 rounded bg-line px-1.5 font-mono text-[11px] leading-5 font-semibold text-text-muted"
                      aria-label="AI의 말"
                    >
                      AI
                    </span>
                    <span className="line-clamp-3 text-pretty">{quote}</span>
                  </blockquote>
                )}
              </figure>
            )}
            <h2 className="mt-2 text-[18px] leading-7 font-semibold text-balance">{questions[i]}</h2>
            <p className="mt-1 text-[14px] text-text-muted">
              위 [내 질문] 탭과 파일 탭에서 내 질문과 제출한 파일을 볼 수 있습니다. [답변에 넣기]로 턴 번호를 근거로 붙이세요.
            </p>
          </>
        )}
        <label htmlFor="answer" className="sr-only">
          답변
        </label>
        <textarea
          id="answer"
          value={loading ? '' : (answers[i] ?? '')}
          disabled={loading}
          onChange={(e) => onAnswers(answers.map((a, j) => (j === i ? e.target.value : a)))}
          className="mt-3 min-h-0 flex-1 resize-none rounded-md border border-line-strong bg-panel-raised p-4 text-body text-text outline-none focus:border-brand disabled:opacity-60"
          placeholder={loading ? '질문이 나오면 답변을 입력할 수 있어요' : '답변을 입력하세요'}
        />
        {error && <p className="mt-3 text-[14px] text-alert">{error}</p>}
        <div className="mt-3 flex items-center">
          <span className="tnum font-mono text-[13px] text-text-faint">
            {loading ? 0 : (answers[i]?.length ?? 0).toLocaleString('ko-KR')}자
          </span>
          {i > 0 && !loading && (
            <Button variant="ghost" className="ml-auto" onClick={() => onIndex(i - 1)}>
              이전
            </Button>
          )}
          <Button
            variant="primary"
            className={i > 0 && !loading ? 'ml-2' : 'ml-auto'}
            disabled={busy || loading}
            onClick={() => (last ? onDone(answers) : onIndex(i + 1))}
          >
            {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
            {last ? '완료하고 채점하기' : '다음'}
          </Button>
        </div>
      </div>
    </section>
  )
}
