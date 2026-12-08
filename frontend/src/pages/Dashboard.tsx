import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { Coins, History as HistoryIcon, Loader2, Play, Sparkles, Target, TrendingUp, X } from 'lucide-react'
import { motion } from 'motion/react'
import { PageHeader, SelfShell } from '../components/SelfShell'
import { cx } from '../components/cx'
import { Button, ButtonLink, Panel } from '../components/ui'
import { ErrorState } from '../components/ErrorState'
import { CountUp, GlowBorder, GradientText, Magnetic, StageSection } from '../components/fx'
import { StatHex, type HexStat } from '../components/dashboard/StatHex'
import { TaskRecommendations } from '../components/dashboard/TaskRecommendations'
import { TrendChart } from '../components/dashboard/TrendChart'
import { RecentAttempts } from '../components/dashboard/RecentAttempts'
import { TierCard } from '../components/TierCard'
import { summarize, type CompetencyAvg, type DashboardSummary } from '../data/dashboardSummary'
import { baseTaskId } from '../data/taskBoard'
import { attemptsQuery } from '../data/userQueries'
import { duration, easing } from '../lib/motion'
import { useAuth } from '../auth/auth'
import { useCredits } from '../data/credits'
import { errorMessage } from '../data/queryKeys'

// 내 모든 응시를 한 번에 읽어(GET /api/attempts, 채점된 응시는 역량 점수까지 한꺼번에 온다) 평균을 낸다. 감점식과 가산식은 모두 100점 만점이라 그대로 섞어 평균한다.
const toHex = (c: CompetencyAvg[]): HexStat[] => c.map((s) => ({ key: s.key, name: s.name, score: s.avg, max: 100, color: s.color }))

function CompetencyRow({ i, c, active, onActive }: { i: number; c: CompetencyAvg; active: boolean; onActive: (on: boolean) => void }) {
  return (
    <li
      onMouseEnter={() => onActive(true)}
      onMouseLeave={() => onActive(false)}
      className={cx('rounded-md px-3 py-2 transition-colors duration-150', active && 'bg-stage-raised')}
    >
      <div className="flex items-baseline gap-2">
        <span
          className="size-2 shrink-0 translate-y-[-1px] rounded-full"
          style={{ background: c.color, boxShadow: `0 0 10px ${c.color}` }}
          aria-hidden
        />
        <span className="text-[15px] font-semibold text-stage-text">{c.name}</span>
        <span className="tnum ml-auto w-16 text-right font-mono text-[15px] font-semibold text-stage-text">
          {c.avg}
          <span className="text-[12px] text-stage-faint">/100</span>
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stage-raised">
        <motion.div
          className="h-full w-full origin-left rounded-full"
          style={{ background: c.color, boxShadow: `0 0 12px ${c.color}` }}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: c.avg / 100 }}
          transition={{ duration: duration.crawl, ease: easing.expo, delay: 0.3 + i * 0.06 }}
        />
      </div>
    </li>
  )
}

function Loading() {
  return (
    <p className="m-8 flex items-center gap-2 text-body text-text-muted" role="status">
      <Loader2 size={18} className="animate-spin" aria-hidden /> 불러오는 중
    </p>
  )
}

function EmptyState() {
  return (
    <div className="mx-auto mt-16 flex max-w-[560px] flex-col items-center gap-3 rounded-2xl border border-dashed border-line-strong bg-panel/60 px-10 py-12 text-center">
      <HistoryIcon size={28} className="text-text-faint" aria-hidden />
      <p className="text-[17px] font-semibold text-text">아직 응시한 과제가 없어요</p>
      <p className="text-[14px] text-text-muted">과제를 풀고 채점이 끝나면 평균 점수와 역량 추이가 여기에 모여요.</p>
      <ButtonLink to="/tasks" variant="primary" className="mt-2">
        <Play size={18} aria-hidden /> 과제 보러 가기
      </ButtonLink>
      {/* 처음 온 회원에게도 내 MMR(초기값)에 맞는 첫 과제를 권한다 */}
      <div className="mt-4 w-full text-left">
        <TaskRecommendations />
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const q = useQuery(attemptsQuery(false))
  const error = errorMessage(q.error)
  const rows = q.data
  const submitted = useMemo(() => (rows ?? []).filter((a) => a.status !== 'SOLVING' && !a.empty), [rows])
  // 목록에 없는 과제 이름이 주소에 있으면 걸러내지 않고 전체를 보여 준다
  const wanted = params.get('task')
  const taskFilter = wanted && submitted.some((a) => baseTaskId(a.taskId) === wanted) ? wanted : null
  const summary = useMemo(() => summarize(submitted, taskFilter), [submitted, taskFilter])
  const filterTitle = taskFilter ? (summary.tasks[0]?.title ?? taskFilter) : null

  return (
    <SelfShell
      header={
        <PageHeader label="SELF-CHECK DASHBOARD" title={`${user?.name ?? ''}님의 역량 시트`}>
          <Magnetic>
            <ButtonLink to="/tasks" variant="primary">
              <Play size={18} aria-hidden /> 새 과제 응시
            </ButtonLink>
          </Magnetic>
        </PageHeader>
      }
    >
      {error ? (
        <ErrorState message={error} onRetry={() => void q.refetch()} className="mt-16" />
      ) : !rows ? (
        <Loading />
      ) : submitted.length === 0 ? (
        <EmptyState />
      ) : (
        <DashboardBody
          summary={summary}
          filterTitle={filterTitle}
          onPickTask={(id) => setParams({ task: id }, { replace: true })}
          onClearFilter={() => setParams({}, { replace: true })}
        />
      )}
    </SelfShell>
  )
}

function DashboardBody({
  summary,
  filterTitle,
  onPickTask,
  onClearFilter,
}: {
  summary: DashboardSummary
  filterTitle: string | null
  onPickTask: (id: string) => void
  onClearFilter: () => void
}) {
  const { state: credits } = useCredits()
  const unlimited = useAuth().user?.role === 'ADMIN'
  const [active, setActive] = useState<string | null>(null)
  const { strongest, weakest } = summary

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-8 py-6">
      {filterTitle && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-brand/30 bg-brand/8 px-5 py-2.5" role="status">
          <span className="text-[15px] text-text">
            <b className="font-semibold">{filterTitle}</b> 과제만 보고 있어요
          </span>
          <Button variant="secondary" className="ml-auto min-h-10" onClick={onClearFilter}>
            <X size={16} aria-hidden /> 전체 보기
          </Button>
        </div>
      )}

      <StageSection aria-label="내 전체 응시 요약">
        {summary.scoredCount === 0 ? (
          <div className="flex flex-col items-start gap-3 px-10 py-10">
            <span className="label text-stage-muted">OVERALL</span>
            <p className="text-[22px] font-bold text-stage-text">채점이 끝나면 평균 점수가 나와요</p>
            <p className="text-[14px] text-stage-muted">
              응시 {summary.attemptCount}회가 채점을 기다리고 있어요. 아래 목록에서 진행 상황을 볼 수 있어요.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-[300px_minmax(0,1fr)_340px] items-center gap-6 px-10 py-8">
            <div className="flex flex-col gap-5">
              <div>
                <span className="label text-stage-muted">AVERAGE SCORE</span>
                <div className="flex items-baseline gap-2">
                  <CountUp
                    value={summary.avgTotal ?? 0}
                    decimals={1}
                    className="font-mono text-[88px] leading-[96px] font-semibold tracking-[-0.04em] text-brand-gradient"
                  />
                  <span className="font-mono text-[18px] text-stage-muted">/100</span>
                </div>
                <p className="mt-1 text-[15px] text-stage-muted">
                  채점된 {summary.scoredCount}회 평균
                  {summary.vsAverage != null && (
                    <>
                      {', 가장 최근 '}
                      <b className={cx('tnum font-mono font-semibold', summary.vsAverage >= 0 ? 'text-stage-signal' : 'text-stage-alert')}>
                        {summary.latestTotal}점({summary.vsAverage >= 0 ? '+' : ''}
                        {summary.vsAverage})
                      </b>
                    </>
                  )}
                </p>
              </div>
              <dl className="grid grid-cols-2 gap-2">
                <div className="py-1.5">
                  <dt className="label text-stage-muted">ATTEMPTS</dt>
                  <dd className="mt-0.5 flex items-center gap-1.5 text-[15px] text-stage-text">
                    <HistoryIcon size={16} className="text-stage-brand" aria-hidden />
                    <CountUp value={summary.attemptCount} className="font-mono text-[22px] font-semibold" />회
                  </dd>
                </div>
                <div className="py-1.5">
                  <dt className="label text-stage-muted">TASKS</dt>
                  <dd className="mt-0.5 flex items-center gap-1.5 text-[15px] text-stage-text">
                    <Target size={16} className="text-stage-brand" aria-hidden />
                    <CountUp value={summary.taskCount} className="font-mono text-[22px] font-semibold" />개
                  </dd>
                </div>
                {/* 관리자는 크레딧 제한 없이 쓰므로 잔액을 보여 주지 않는다 */}
                {!unlimited && (
                  <div className="col-span-2 py-1.5">
                    <dt className="label text-stage-muted">CREDITS</dt>
                    <dd className="mt-0.5 flex items-center gap-1.5 text-[15px] text-stage-text">
                      <Coins size={16} className="text-stage-caution" aria-hidden />
                      <span role="status" className="text-[14px] font-semibold text-stage-muted">
                        {credits.status === 'loading'
                          ? '조회 중'
                          : credits.status === 'error'
                            ? '조회 실패'
                            : credits.balance.toLocaleString()}
                      </span>
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="flex justify-center">
              <StatHex stats={toHex(summary.competencies)} total={summary.avgTotal ?? 0} active={active} onActive={setActive} size={500} />
            </div>

            <div>
              <div className="mb-2 px-3">
                <span className="label text-stage-muted">COMPETENCY AVERAGE</span>
                <p className="text-[12px] text-stage-muted">역량마다 배점이 달라 모두 100점 만점으로 바꿔 평균했어요</p>
              </div>
              <ul className="flex flex-col gap-0.5">
                {summary.competencies.map((c, i) => (
                  <CompetencyRow key={c.key} i={i} c={c} active={active === c.key} onActive={(on) => setActive(on ? c.key : null)} />
                ))}
              </ul>
            </div>
          </div>
        )}
      </StageSection>

      {summary.scoredCount > 0 && (
        <>
          <div className="grid grid-cols-12 gap-6">
            <Panel reveal label="TREND" title={`최근 ${summary.trend.length}회 종합 점수`} className="col-span-8">
              <TrendChart points={summary.trend} average={summary.avgTotal} />
              {summary.trend.length === 1 && (
                <p className="mt-2 text-[14px] text-text-muted">한 번 더 응시하면 점수가 어떻게 변하는지 선으로 이어서 보여 드려요.</p>
              )}
            </Panel>
            <div className="col-span-4">
              <TierCard />
            </div>
          </div>

          <div className="grid grid-cols-12 gap-6">
            <Panel reveal label="STRENGTH" title="가장 강한 역량" className="col-span-4">
              {strongest && (
                <div className="flex items-center gap-3">
                  <span
                    className="inline-flex size-11 items-center justify-center rounded-md"
                    style={{ background: `color-mix(in srgb, ${strongest.color} 14%, transparent)`, color: strongest.color }}
                  >
                    <Sparkles size={22} aria-hidden />
                  </span>
                  <div>
                    <p className="text-[19px] font-bold text-text">{strongest.name}</p>
                    <p className="tnum font-mono text-[14px] text-text-muted">평균 {strongest.avg}/100</p>
                  </div>
                </div>
              )}
              {strongest && <p className="mt-3 text-[14px] text-text-muted">{strongest.desc}</p>}
            </Panel>

            <GlowBorder className="col-span-8 rounded-md">
              <Panel reveal label="NEXT GOAL" title="기를 역량" className="h-full" flush>
                {weakest ? (
                  <div className="px-5 pt-4 pb-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="inline-flex size-11 items-center justify-center rounded-md"
                        style={{ background: `color-mix(in srgb, ${weakest.color} 14%, transparent)`, color: weakest.color }}
                      >
                        <TrendingUp size={22} aria-hidden />
                      </span>
                      <div>
                        <p className="text-[19px] font-bold text-text">
                          <GradientText>{weakest.name}</GradientText> 끌어올리기
                        </p>
                        <p className="text-[14px] text-text-muted">{weakest.desc}</p>
                      </div>
                      <span className="tnum ml-auto font-mono text-[14px] text-text">평균 {weakest.avg}/100</span>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-panel-raised">
                      <motion.div
                        className="h-full w-full origin-left rounded-full"
                        style={{ background: weakest.color }}
                        initial={{ scaleX: 0 }}
                        whileInView={{ scaleX: weakest.avg / 100 }}
                        viewport={{ once: true }}
                        transition={{ duration: duration.crawl, ease: easing.expo }}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="px-5 pt-4 pb-3 text-[14px] text-text-muted">역량 점수가 쌓이면 가장 먼저 키울 역량을 알려 드려요.</p>
                )}
                {/* 추천 과제: 내 MMR 에 맞는 과제(이어서 풀기, 처음 도전, 다시 도전) */}
                <TaskRecommendations />
              </Panel>
            </GlowBorder>
          </div>
        </>
      )}

      <section aria-labelledby="recent-h">
        <div className="mb-3 flex items-baseline gap-3">
          <span className="label">RECENT</span>
          <h2 id="recent-h" className="text-h2 font-semibold text-text">
            최근 응시
          </h2>
          <span className="text-[13px] text-text-muted">과제 이름을 누르면 그 과제만 걸러 봐요</span>
        </div>
        <RecentAttempts rows={summary.recent} onPickTask={onPickTask} />
      </section>
    </div>
  )
}
