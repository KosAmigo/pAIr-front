import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Building2, Check, Hourglass, Loader2, Sparkles } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { cx } from '../components/cx'
import { ButtonLink, Logo } from '../components/ui'
import { Aurora, Glass, GlowBorder, GradientText, Particles, Reveal, RevealGroup, RevealItem } from '../components/fx'
import { ErrorState } from '../components/ErrorState'
import { attemptQuery, candidateSummaryQuery } from '../data/userQueries'
import { strengthRows } from '../data/reportModels'
import { errorMessage } from '../data/queryKeys'
import { readLiveExam } from '../proctor/liveExam.ts'
import { duration, easing } from '../lib/motion'

const pad = (n: number) => String(n).padStart(2, '0')
function fmtTime(iso: string | null | undefined): string {
  if (!iso) return '-'
  const d = new Date(iso)
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

const NEXT: { label: string; hint: string; icon: typeof Check; state: 'done' | 'now' | 'later' }[] = [
  { label: '제출 완료', hint: '과제와 후속 질문 답변이 저장됐습니다', icon: Check, state: 'done' },
  { label: 'AI 채점', hint: '풀이 과정 전체를 6가지 역량으로 채점합니다', icon: Sparkles, state: 'now' },
  { label: '기업이 결과 안내', hint: '시험을 안내한 기업에서 직접 연락드립니다', icon: Building2, state: 'later' },
]

export default function Submitted() {
  const reduce = useReducedMotion()
  const { sessionId = '' } = useParams()
  const [sessionTitle] = useState(() => readLiveExam(sessionId)?.title ?? null)
  const q = useQuery(attemptQuery(sessionId))
  const view = q.data ?? null
  const error = errorMessage(q.error)
  const summary = useQuery(candidateSummaryQuery(sessionId)).data
  const strengths = strengthRows(summary?.state === 'ready' ? summary.rows : null)
  const summaryPending = summary?.state === 'pending'
  const [fire, setFire] = useState(false)
  useEffect(() => {
    const t = window.setTimeout(() => setFire(true), 900)
    return () => window.clearTimeout(t)
  }, [])
  const draw = (delay: number) =>
    reduce
      ? {}
      : { initial: { pathLength: 0 }, animate: { pathLength: 1 }, transition: { duration: duration.slow, ease: easing.expo, delay } }
  return (
    <div className="relative isolate flex min-h-full flex-col overflow-hidden">
      <Aurora variant="full" />
      <Particles fire={fire} origin={{ x: 0.5, y: 0.26 }} />
      <header className="glass relative z-10 flex h-16 items-center justify-between rounded-none! border-0! border-b! border-line/70! px-8 shadow-none!">
        <Logo />
        {sessionTitle && <span className="truncate text-[13px] font-medium text-text-muted">{sessionTitle}</span>}
      </header>

      <main className="relative z-10 flex flex-1 flex-col items-center px-8 pt-14 pb-16">
        <div className="relative flex size-40 items-center justify-center">
          {!reduce &&
            [0, 1, 2].map((i) => (
              <span
                key={i}
                aria-hidden
                className="submit-ripple absolute inset-4 rounded-full border-2 border-signal/40"
                style={{ animationDelay: `${i * 0.9}s` }}
              />
            ))}
          <span
            aria-hidden
            className="absolute inset-6 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--color-signal)_22%,transparent),transparent_70%)]"
          />
          <GlowBorder className="rounded-full">
            <span className="relative flex size-28 items-center justify-center rounded-full bg-white/90 shadow-lg">
              <svg viewBox="0 0 96 96" className="size-24" aria-hidden>
                <motion.circle
                  cx="48"
                  cy="48"
                  r="42"
                  fill="none"
                  stroke="var(--color-signal)"
                  strokeWidth="5"
                  strokeLinecap="round"
                  {...draw(0.1)}
                />
                <motion.path
                  d="M30 49 L43 62 L67 36"
                  fill="none"
                  stroke="var(--color-signal)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  {...draw(0.55)}
                />
              </svg>
            </span>
          </GlowBorder>
        </div>

        <Reveal delay={0.6} className="mt-6 text-center">
          <p className="label text-signal">SUBMITTED</p>
          <h1 className="mt-2 text-[44px] leading-[54px] font-extrabold tracking-[-0.035em] text-text">
            제출이 <GradientText>완료</GradientText>되었습니다
          </h1>
          <p className="mt-3 text-[17px] leading-7 text-text-muted">
            수고하셨습니다. 결과는 기업을 통해 안내됩니다.
            <br />이 시험은 복기를 제공하지 않습니다.
          </p>
        </Reveal>

        <Reveal delay={0.9} className="mt-10 w-[640px] max-w-full">
          {error ? (
            <ErrorState message={error} onRetry={() => void q.refetch()} />
          ) : !view ? (
            <p className="flex items-center justify-center gap-2 py-6 text-[15px] text-text-muted">
              <Loader2 size={16} className="animate-spin" aria-hidden /> 제출 내역을 불러오는 중
            </p>
          ) : (
            <Glass className="submit-receipt rounded-t-2xl bg-white/90! px-8 pt-7 pb-10 shadow-lg!">
              <div className="flex items-baseline justify-between gap-4">
                <p className="label text-brand">SUBMISSION RECEIPT</p>
                <p className="tnum font-mono text-[12px] text-text-faint">{fmtTime(view.attempt.startedAt)}</p>
              </div>
              {sessionTitle && <p className="mt-2 text-[18px] leading-7 font-bold text-text">{sessionTitle}</p>}

              <RevealGroup as="ul" className="mt-5 flex flex-col gap-2">
                <RevealItem as="li" className="flex items-center gap-3 rounded-xl border border-signal/25 bg-signal/5 px-4 py-3">
                  <span aria-hidden className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-signal text-white">
                    <Check size={16} strokeWidth={3} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-text">{view.task.title}</span>
                    <span className="text-[13px] text-text-muted">제출 완료</span>
                  </span>
                  <span className="tnum shrink-0 font-mono text-[13px] text-text-muted">{fmtTime(view.attempt.submittedAt).slice(11)}</span>
                </RevealItem>
              </RevealGroup>

              <div aria-hidden className="my-6 border-t-2 border-dashed border-line-strong" />
              {/* 응시 번호는 응시자가 기업에 문의할 때 쓰는 접수 번호로 보여 준다. 제출 시각을 아직 못 받았으면 빈 '-' 대신 줄을 뺀다 */}
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-[14px]">
                <dt className="label self-center">RECEIPT NO.</dt>
                <dd className="min-w-0">
                  <span className="tnum font-mono text-[13px] text-text">#{view.attempt.id}</span>
                  <span className="ml-2 text-[12px] text-text-muted">기업에 문의할 때 이 번호를 알려 주세요</span>
                </dd>
                {view.attempt.submittedAt && (
                  <>
                    <dt className="label self-center">SUBMITTED</dt>
                    <dd className="tnum font-mono text-[13px] text-text">{fmtTime(view.attempt.submittedAt)}</dd>
                  </>
                )}
              </dl>
            </Glass>
          )}
        </Reveal>

        {strengths.length > 0 && (
          <Reveal delay={1.1} className="mt-10 w-[640px] max-w-full">
            <section aria-label="결과 요약" className="rounded-2xl border border-line bg-panel/90 p-6 shadow-md">
              <p className="label text-brand">RESULT SUMMARY</p>
              <h2 className="mt-1 text-[20px] leading-7 font-bold text-text">역량별로 잘한 점</h2>
              <ul className="mt-4 flex flex-col gap-3">
                {strengths.map((s) => (
                  <li key={s.key} className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-signal/10 text-signal">
                      <Check size={14} strokeWidth={3} aria-hidden />
                    </span>
                    <p className="min-w-0 text-[15px] leading-6 text-text">
                      <b className="font-semibold">{s.name}</b> {s.strength}
                    </p>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[13px] text-text-muted">점수와 순위는 기업에서 안내해요.</p>
            </section>
          </Reveal>
        )}

        {summaryPending && (
          <Reveal delay={1.1} className="mt-10 w-[640px] max-w-full">
            <p
              role="status"
              data-testid="summary-pending"
              className="rounded-2xl border border-line bg-panel/90 px-6 py-4 text-[14px] text-text-muted"
            >
              채점이 끝나면 역량별로 잘한 점을 여기에 보여 드려요.
            </p>
          </Reveal>
        )}

        <Reveal delay={1.2} className="mt-10 w-[760px] max-w-full">
          <p className="label text-center">WHAT&apos;S NEXT</p>
          <ol className="mt-4 grid grid-cols-3">
            {NEXT.map((n, i) => (
              <li key={n.label} className="relative flex flex-col items-center px-3 text-center">
                {i > 0 && (
                  <span
                    aria-hidden
                    className={cx(
                      'absolute top-[21px] right-[calc(50%+30px)] left-[calc(-50%+30px)] h-[3px] rounded-full',
                      n.state === 'later' ? 'bg-line' : 'bg-brand-gradient',
                    )}
                  />
                )}
                <span className="relative">
                  {n.state === 'now' && <span aria-hidden className="rec-pulse absolute -inset-2 rounded-full border-2 border-brand/35" />}
                  <span
                    className={cx(
                      'relative flex size-11 items-center justify-center rounded-full',
                      n.state === 'done' && 'bg-signal text-white shadow-md',
                      n.state === 'now' && 'glow bg-panel text-brand [--glow:var(--color-brand)]',
                      n.state === 'later' && 'border border-line-strong bg-panel text-text-faint',
                    )}
                  >
                    {n.state === 'now' ? (
                      <Hourglass size={19} aria-hidden />
                    ) : (
                      <n.icon size={19} strokeWidth={n.state === 'done' ? 3 : 1.9} aria-hidden />
                    )}
                  </span>
                </span>
                <span className={cx('mt-3 text-[15px] font-semibold', n.state === 'later' ? 'text-text-muted' : 'text-text')}>
                  {n.label}
                </span>
                <span className="mt-1 text-[13px] leading-5 break-keep text-text-muted">{n.hint}</span>
              </li>
            ))}
          </ol>
        </Reveal>

        <ButtonLink to="/" variant="secondary" size="lg" className="mt-12">
          처음으로
        </ButtonLink>
      </main>
    </div>
  )
}
