import { useState, type ReactNode } from 'react'
import { Bot, ChevronDown, CircleAlert, CircleCheck, User } from 'lucide-react'
import { cx } from '../components/cx'
import { Panel } from '../components/ui'
import { ScoreHero, StageSep } from '../components/report/ScoreHero'
import { CompetencyCards } from '../components/report/CompetencyCards'
import { TaskFormatCard } from '../components/report/TaskFormatCard'
import { QuestionScoreCard } from '../components/report/QuestionScoreCard'
import { ReportSummaryCard } from '../components/report/ReportSummaryCard'
import { FeedbackCards, GrowCards, HistoryCompare, TierChangeCard } from '../components/report/CoachingBlocks'
import { EvaluationFacts, EvaluationHead, EvaluationTable } from '../components/report/EvaluationBlocks'
import { AdditiveDetail, EvidenceChips, ResultBanner } from '../components/report/AdditiveChecks'
import { hiddenSummary, isAdditiveReport, itemNote, itemView, resultView } from '../data/additiveReport'
import { attemptLanguage, LANGUAGE_LABEL } from '../lib/taskLanguages'
import { feedbackByKey, growCards, historyChanges, ratingChange } from '../data/reportModels'
import type { CheckResult, Coaching, Evaluation, JudgeView, Report, Turn } from '../api'
import type { QuestionResults } from '../data/questions'

// 채점 리포트 본문(감점식 채점, pAIr-docs/평가/채점_기준표.md: 6개 항목, 총점 100점).
// 자가진단 화면은 pages/Report.tsx, 콘솔 응시 상세는 pages/console/ConsoleAttempt.tsx 가 이 본문을 쓴다.

const ITEM_COLORS: Record<string, string> = {
  usage: 'var(--color-branch-2)',
  control: 'var(--color-branch-3)',
  decomposition: 'var(--color-branch-4)',
  delegation: 'var(--color-comp-7)',
  reproducibility: 'var(--color-branch-4)',
  delivery: 'var(--color-branch-5)',
  potential: 'var(--color-comp-6)',
}

function fmtDuration(sec: number | null) {
  if (sec == null) return '-'
  return [Math.floor(sec / 3600), Math.floor((sec % 3600) / 60), sec % 60].map((n) => String(n).padStart(2, '0')).join(':')
}

function Quote({ m, selected }: { m: Turn; selected: boolean }) {
  const ai = m.role === 'ai'
  return (
    <blockquote
      id={`turn-${m.turn}`}
      className={cx(
        'rounded-sm border-l-2 px-4 py-3 transition-colors duration-[180ms]',
        ai ? 'border-info' : 'border-text-muted',
        selected ? 'bg-panel-raised ring-1 ring-brand' : 'bg-panel-raised/60',
      )}
    >
      <div className="flex items-center gap-2 font-mono text-[12px] text-text-muted">
        {ai ? <Bot size={14} className="text-info" aria-hidden /> : <User size={14} aria-hidden />}
        <span>#T{String(m.turn).padStart(2, '0')}</span>
        <span className={ai ? 'text-info' : 'text-text'}>{ai ? 'AI' : '응시자'}</span>
        <span>{m.time}</span>
      </div>
      <p className="mt-1 max-h-64 overflow-auto text-[15px] leading-6 whitespace-pre-wrap text-text">{m.text}</p>
    </blockquote>
  )
}

const statusView: Record<CheckResult['status'], { text: string; cls: string }> = {
  AWARDED: { text: '보임', cls: 'text-signal' },
  NOT_SHOWN: { text: '안 보임', cls: 'text-text-muted' },
  PARTIAL: { text: '일부 달성', cls: 'text-caution' },
  DEDUCTED: { text: '감점', cls: 'text-alert' },
  PASSED: { text: '통과', cls: 'text-signal' },
  SKIPPED: { text: '적용 안 함', cls: 'text-text-faint' },
  NO_EVIDENCE: { text: '근거 없음', cls: 'text-caution' },
  SPLIT: { text: '판정 엇갈림', cls: 'text-caution' },
}

/** 같은 모델을 여러 번 부른 판정(openai, openai#2 …)을 모델당 한 줄로 합친다. 이유는 걸렸다고 한 호출의 것을 먼저 쓴다 */
function byModel(judges: JudgeView[]) {
  const groups = new Map<string, JudgeView[]>()
  for (const j of judges) {
    const key = j.judge.split('#')[0]
    groups.set(key, [...(groups.get(key) ?? []), j])
  }
  return [...groups.values()].map((calls) => {
    const yes = calls.filter((j) => j.violated)
    return {
      model: calls[0].model,
      yes: yes.length,
      all: calls.length,
      reason: (yes.find((j) => j.evidence.length > 0) ?? yes[0] ?? calls[0]).reason,
    }
  })
}

function CheckRow({
  c,
  onEvidence,
  onFollowup,
  showModels,
}: {
  c: CheckResult
  onEvidence: (turn: number) => void
  onFollowup: (q: number) => void
  showModels: boolean
}) {
  const s = statusView[c.status]
  const deducted = c.status === 'DEDUCTED'
  // 모델별 판정은 엇갈린 항목에서만 나눠 보여 준다. 모델별 기록이 없는 예전 리포트는 합친 이유를 그대로 쓴다
  const split = c.status === 'SPLIT' && !!c.judges?.length
  return (
    <tr className="border-t border-line align-top">
      <td className="py-2.5 pr-3 pl-7 font-mono text-[12px] text-text-muted">{c.code}</td>
      <td className={cx('py-2.5 pr-4 text-[14px] leading-6', deducted ? 'text-text' : 'text-text-muted')}>{c.label}</td>
      <td className="py-2.5 pr-4 font-mono text-[12px] text-text-faint">{c.method === 'AUTO' ? '자동' : '판정'}</td>
      <td className="tnum py-2.5 pr-4 text-right font-mono text-[14px] whitespace-nowrap">
        {deducted ? (
          <span className="font-semibold text-alert">-{c.deducted}</span>
        ) : c.status === 'SPLIT' && c.deducted > 0 ? (
          <span className="text-caution">
            <span className="font-semibold">-{c.deducted}</span> 엇갈림
          </span>
        ) : (
          <span className={s.cls}>{s.text}</span>
        )}
      </td>
      <td className="py-2.5 pr-4">
        {!split && c.reason && <p className="text-[14px] leading-6 text-text-muted">{c.reason}</p>}
        <EvidenceChips evidence={c.evidence} onTurn={onEvidence} onFollowup={onFollowup} />
        {split && showModels && (
          <ul className="mt-1.5 space-y-0.5 border-l border-line pl-2.5">
            {byModel(c.judges!).map((j) => (
              <li key={j.model} className="text-[13px] leading-5 text-text-faint">
                <span className="font-mono">{j.model}</span>{' '}
                <span className={j.yes === 0 ? 'text-signal' : j.yes === j.all ? 'text-alert' : 'text-caution'}>
                  {j.yes === 0 ? '안 걸림' : j.yes === j.all ? '걸림' : `${j.all}번 중 ${j.yes}번 걸림`}
                </span>
                {j.reason && <> │ {j.reason}</>}
              </li>
            ))}
          </ul>
        )}
      </td>
    </tr>
  )
}

/**
 * 리포트 본문. 세 가지 모양이 있다.
 * - evaluation 이 있으면 실전 평가 문서(기업 담당자용): 코칭 문구 없이 점수·위치·근거·감독·시간
 * - coaching 이 있으면 자가진단 코칭(응시자 본인용): 기를 역량, 티어 변화, 역량별 피드백, 지난 응시 비교
 * - 둘 다 없으면 예전 모양(감점 내역 카드). 서버가 늦게 배포돼도 깨지지 않는다
 * extra: 점수 머리 바로 아래에 넣을 카드(자가진단 리포트의 MMR 변화 등)
 */
export function ReportView({
  r,
  bare,
  extra,
  taskCode,
  coaching,
  evaluation,
  questions,
  noTaskFormat,
  selfView,
}: {
  r: Report
  bare?: boolean
  extra?: ReactNode
  taskCode?: string
  coaching?: Coaching | null
  evaluation?: Evaluation | null
  questions?: QuestionResults | null
  noTaskFormat?: boolean
  selfView?: boolean
}) {
  const [selected, setSelected] = useState<number | null>(null)
  const showTurn = (t: number) => {
    setSelected(t)
    document.getElementById(`turn-${t}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
  const showFollowup = (q: number) => {
    const el = document.getElementById(`followup-q${q}`) ?? document.getElementById('followup-answers')
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
  // 자가진단(응시자 본인)에는 채점 모델명, 어시스턴트 모델명, 토큰 표, R1 REPLAY 를 보이지 않는다. 실전 기업 화면과 관리자 화면은 그대로 둔다
  const tokens = selfView ? [] : Object.entries(r.tokens ?? {})
  const additive = isAdditiveReport(r)
  const result = additive ? resultView(r.items) : null
  const hidden = selfView ? hiddenSummary(r) : null
  const live = !!evaluation
  const coach = live ? null : coaching
  const grow = growCards(coach)
  const feedback = feedbackByKey(coach)
  const rating = ratingChange(coach)
  const history = historyChanges(coach, Object.fromEntries(r.items.map((it) => [it.key, it.score])), r.attemptId)
  const checkTable = (it: Report['items'][number]) =>
    additive ? (
      <AdditiveDetail item={it} onTurn={showTurn} onFollowup={showFollowup} showModels={!selfView} />
    ) : (
      <div className="bg-panel-sunken pb-1">
        <table className="w-full">
          <thead>
            <tr>
              {['CODE', '체크 항목', '판정', '결과', '이유와 근거'].map((h, i) => (
                <th
                  key={h}
                  className={cx(
                    'label h-8 pr-4 text-left font-medium',
                    i === 0 && 'w-16 pl-7',
                    i === 2 && 'w-14',
                    i === 3 && 'w-24 text-right',
                  )}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="fx-rows">
            {it.checks.map((k) => (
              <CheckRow key={k.code} c={k} onEvidence={showTurn} onFollowup={showFollowup} showModels={!selfView} />
            ))}
          </tbody>
        </table>
      </div>
    )
  const cardItems = r.items.map((it) => {
    const lost = it.checks.filter((k) => k.status === 'DEDUCTED')
    return {
      key: it.key,
      name: it.name,
      score: it.score,
      max: it.max,
      color: ITEM_COLORS[it.key] ?? 'var(--color-text-muted)',
      note: additive ? itemNote(itemView(it)) : lost.length === 0 ? '감점 없음' : `감점 ${lost.length}건, -${it.max - it.score}점`,
      detail: checkTable(it),
    }
  })
  return (
    <div className="@container">
      <div className={cx('mx-auto grid max-w-[1440px] grid-cols-12 gap-2', !bare && 'p-8')}>
        <ScoreHero
          kind={live ? 'LIVE EVALUATION REPORT' : undefined}
          title={r.taskTitle}
          meta={
            <>
              <span>{new Date(r.startedAt).toLocaleString('ko-KR')}</span>
              <StageSep />
              {attemptLanguage({ taskId: taskCode ?? r.taskId, taskType: r.taskType }) && (
                <>
                  <span>{LANGUAGE_LABEL[attemptLanguage({ taskId: taskCode ?? r.taskId, taskType: r.taskType })!]}로 풀었어요</span>
                  <StageSep />
                </>
              )}
              <span>소요 {fmtDuration(r.durationSec)}</span>
              {/* 모델 줄이 붙는 화면은 둘째 줄을 새 줄로 시작해, 줄이 넘어갈 때 구분선이 줄 맨 앞에 남지 않게 한다 */}
              {selfView ? <StageSep /> : <span className="basis-full" aria-hidden />}
              <span>AI 대화 {r.chatTurns}턴</span>
              {!selfView && (
                <>
                  <StageSep />
                  <span>어시스턴트 {r.assistant}</span>
                  <StageSep />
                  <span>채점 {r.judgeModel}</span>
                </>
              )}
            </>
          }
          total={live && Number.isFinite(evaluation.total) ? evaluation.total : r.total}
          max={r.max}
          items={r.items.map((it) => ({
            key: it.key,
            name: it.name,
            score: it.score,
            max: it.max,
            color: ITEM_COLORS[it.key] ?? 'var(--color-stage-muted)',
          }))}
          aside={
            live
              ? `실전 평가, ${r.items.length}개 역량`
              : additive
                ? `가산식, ${r.items.length}개 항목`
                : `감점식, ${r.items.length}개 항목`
          }
          seenKey={`${r.taskTitle}-${r.startedAt}`}
        />

        {result && <ResultBanner result={result} />}

        {!noTaskFormat && <TaskFormatCard attemptId={r.attemptId} />}

        {live ? (
          <>
            <EvaluationHead e={evaluation} />
            <EvaluationTable e={evaluation} onTurn={showTurn} />
            <EvaluationFacts e={evaluation} />
            <details className="group col-span-12 rounded-md border border-line bg-panel">
              <summary className="flex h-11 cursor-pointer items-center gap-2 px-4 text-[15px] font-semibold text-text marker:content-none">
                <ChevronDown size={16} className="transition-transform duration-150 group-open:rotate-180" aria-hidden />{' '}
                {additive ? '체크표 전체' : '감점 체크표 전체'}
              </summary>
              <div className="border-t border-line p-3">
                <CompetencyCards
                  title={additive ? '항목별 점수와 보여 준 것' : '항목별 점수와 감점 내역'}
                  hint={additive ? '카드를 누르면 받은 점수의 근거가 펼쳐집니다' : undefined}
                  items={cardItems}
                />
              </div>
            </details>
          </>
        ) : (
          <>
            <ReportSummaryCard summary={r.summary} />
            <GrowCards cards={grow} />
            {rating && <TierChangeCard change={rating} />}
            {extra}
            {feedback.size > 0 ? (
              <FeedbackCards
                cards={cardItems.map((c) => ({
                  key: c.key,
                  name: c.name,
                  score: c.score,
                  max: c.max,
                  color: c.color,
                  feedback: feedback.get(c.key) ?? null,
                  fallbackNote: c.note,
                  detail: c.detail,
                }))}
              />
            ) : (
              <CompetencyCards
                title={additive ? '항목별 점수와 보여 준 것' : '항목별 점수와 감점 내역'}
                hint={additive ? '카드를 누르면 받은 점수의 근거가 펼쳐집니다' : undefined}
                items={cardItems}
              />
            )}
            <HistoryCompare rows={history} count={coach?.history?.length ?? 0} />
          </>
        )}

        <div id="followup-answers" className="col-span-12 grid empty:hidden">
          <QuestionScoreCard results={questions ?? r.questions} />
        </div>

        <Panel
          reveal
          label="TRANSCRIPT"
          title="AI 대화 기록"
          className="col-span-12 @5xl:col-span-7"
          bodyClassName="max-h-[720px] overflow-auto space-y-2"
        >
          {r.transcript.length === 0 ? (
            <p className="text-[15px] text-text-muted">AI와 나눈 대화가 없습니다.</p>
          ) : (
            r.transcript.map((t) => <Quote key={t.turn} m={t} selected={selected === t.turn} />)
          )}
        </Panel>

        <div className="col-span-12 flex min-w-0 flex-col gap-2 @5xl:col-span-5">
          {!selfView && r.r2KeyTurns && r.r2KeyTurns.length > 0 && (
            <Panel reveal label="R1 REPLAY" title="재현성: 다시 실행 판정">
              <ul className="space-y-3">
                {r.r2KeyTurns.map((k) => (
                  <li key={k.turn}>
                    <div className="flex items-center gap-2 text-[14px]">
                      <button
                        type="button"
                        onClick={() => showTurn(k.turn)}
                        className="rounded-sm bg-info/12 px-1.5 font-mono text-[12px] text-info hover:bg-info/20"
                      >
                        #T{String(k.turn).padStart(2, '0')}
                      </button>
                      <span className="text-text-muted">최종 결과물 반영률</span>
                      <span className="tnum font-mono">{Math.round(k.adoption * 100)}%</span>
                    </div>
                    <ul className="mt-1 space-y-1 pl-2">
                      {k.verdicts.map((v) => (
                        <li key={v.replay} className="flex items-start gap-2 text-[14px] leading-6">
                          {v.same ? (
                            <CircleCheck size={16} className="mt-1 shrink-0 text-signal" aria-label="같은 해결책" />
                          ) : (
                            <CircleAlert size={16} className="mt-1 shrink-0 text-caution" aria-label="다른 해결책" />
                          )}
                          <span className="text-text-muted">
                            다시 실행 {v.replay}: {v.reason}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {hidden && (
            <Panel reveal label="HIDDEN TESTS" title="숨은 테스트 케이스 결과">
              <p data-testid="hidden-summary" className="text-[15px] font-semibold text-text">
                {hidden.text}
              </p>
              {hidden.note && <p className="mt-1.5 text-[14px] leading-6 text-text-muted">{hidden.note}</p>}
            </Panel>
          )}

          {!selfView && r.hiddenTests && (
            <Panel
              reveal
              label="HIDDEN TESTS"
              title={r.hiddenTests.every((t) => /^(required|optional)_\d+$/.test(t.name)) ? '숨은 테스트 케이스 결과' : '숨은 테스트 결과'}
            >
              <ul className="space-y-1 font-mono text-[13px]">
                {r.hiddenTests.map((t) => (
                  // 테스트 이름은 띄어쓰기 없이 길 수 있어(test_order_...) 칸 끝에서 아무 글자에서나 줄을 바꾼다
                  <li key={t.name} className={cx('flex gap-2', t.passed ? 'text-signal' : 'text-alert')}>
                    <span className="shrink-0">{t.passed ? '[OK]' : '[X] '}</span>
                    <span className="min-w-0 break-all">{t.name}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {tokens.length > 0 && (
            <Panel reveal label="NOTES" title="채점 메모">
              <h3 className="label">TOKENS</h3>
              <table className="mt-2 w-full font-mono text-[13px]">
                <tbody>
                  {tokens.map(([k, v]) => (
                    <tr key={k} className="text-text-muted">
                      <td className="py-0.5">
                        {k === 'assistant' ? '어시스턴트' : k === 'r2Replay' ? '다시 실행(R1)' : v.model ? `채점 ${v.model}` : '채점'}
                      </td>
                      <td className="tnum text-right">
                        in {v.input.toLocaleString()}
                        {v.cachedInput ? <span className="text-text-faint"> (캐시 {v.cachedInput.toLocaleString()})</span> : null}
                      </td>
                      <td className="tnum text-right">out {v.output.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          )}
        </div>
      </div>
    </div>
  )
}
