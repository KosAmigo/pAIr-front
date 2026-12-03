import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, CircleAlert, Coins, Layers, Sparkles, Trash2, TriangleAlert, X, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { TRACK_TONE } from './trackTone'
import { CHIP, CHIP_NEUTRAL, MIN_CHIP, MODE_CHIP } from './genChips'
import { TRACK_ICON } from '../../../components/domainIcons'
import { cx } from '../../../components/cx'
import { canCancel, cancelErrorMessage, fmtUsd, jobFill, jobViewOf, stepPlanOf, taskGenApi, taskGone, type JobRow } from '../../../data/taskGen'
import { agoLabel, costView, hasUnreadDone, isEnded, stageBadge, statusKindOf, type CostLevel, type ListTab, type StageBadge } from '../../../data/taskGenJobs'
import { GenListTabs, LIST_PANEL_ID, LIST_TAB_ID } from './GenListTabs'
import { GenStatusIcon } from './GenStatusIcon'
import { useNow } from '../format'
import { GenPlanBar } from './GenPlanBar'
import { GenRefreshButton } from './GenRefreshButton'
import { springs, useShouldAnimate } from '../../../lib/motion'

const isLive = (j: Pick<JobRow, 'status'>) => j.status === 'QUEUED' || j.status === 'RUNNING'
const at = (j: JobRow) => (j.createdAt ? Date.parse(j.createdAt) || 0 : 0)
const endAt = (j: JobRow) => (j.finishedAt ? Date.parse(j.finishedAt) || 0 : at(j))

type CardState = 'live' | 'done' | 'failed' | 'canceled' | 'deleted'
const cardState = (j: JobRow): CardState =>
  isLive(j) ? 'live' : j.status === 'FAILED' ? 'failed' : j.status === 'CANCELED' ? 'canceled' : taskGone(j) ? 'deleted' : 'done'

const CARD: Record<CardState, string> = {
  live: 'border-line bg-white shadow-[0_1px_2px_rgb(15_23_42/0.06)] hover:border-line-strong',
  done: 'border-line bg-white hover:border-brand/40',
  failed: 'border-caution/40 bg-white hover:border-caution/70',
  canceled: 'border-line bg-white hover:border-line-strong',
  deleted: 'border-dashed border-line-strong bg-transparent opacity-70 hover:opacity-100',
}
const CARD_SELECTED = 'ring-2 ring-brand ring-offset-1 ring-offset-white'

export function GenJobList({
  rows,
  error,
  selected,
  read,
  listTab,
  onListTab,
  onSelect,
  onChanged,
  onClearOne,
  onClearAll,
  fetchedAt,
  refreshing,
  onRefresh,
}: {
  rows: JobRow[] | null
  error: string | null
  selected: string | null
  read: ReadonlySet<string>
  listTab: ListTab
  onListTab: (t: ListTab) => void
  onSelect: (jobId: string) => void
  onChanged: () => void
  onClearOne: (jobId: string) => Promise<void>
  onClearAll: () => Promise<void>
  fetchedAt: number | null
  refreshing: boolean
  onRefresh: () => void
}) {
  const [notice, setNotice] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState<string | null>(null)
  const [clearing, setClearing] = useState(false)
  const run = useShouldAnimate()
  const all = rows ?? []
  const active = all.filter(isLive).sort((a, b) => at(a) - at(b))
  const finished = all.filter((j) => !isLive(j)).sort((a, b) => endAt(b) - endAt(a))
  const unread = (j: JobRow) => isEnded(j.status) && !read.has(j.jobId)
  const now = useNow(60_000)

  const cancel = async (j: JobRow) => {
    setCancelling(j.jobId)
    setNotice(null)
    try {
      await taskGenApi.cancel(j.jobId)
    } catch (e) {
      setNotice(cancelErrorMessage(e))
    } finally {
      setCancelling(null)
      onChanged()
    }
  }
  const clearAll = async () => {
    setClearing(true)
    setNotice(null)
    try {
      await onClearAll()
    } catch {
      setNotice('비우지 못했어요. 잠시 뒤 다시 눌러 주세요.')
    } finally {
      setClearing(false)
    }
  }
  const clearOne = async (j: JobRow) => {
    setNotice(null)
    try {
      await onClearOne(j.jobId)
    } catch {
      setNotice('비우지 못했어요. 잠시 뒤 다시 눌러 주세요.')
    }
  }

  const card = (j: JobRow) => (
    <JobCard
      key={j.jobId}
      job={j}
      on={selected === j.jobId}
      unread={unread(j)}
      ago={isEnded(j.status) ? agoLabel(j.finishedAt, now) : null}
      busy={cancelling === j.jobId}
      run={run}
      onSelect={() => onSelect(j.jobId)}
      onCancel={() => void cancel(j)}
      onClear={() => void clearOne(j)}
    />
  )

  return (
    <section aria-labelledby="gen-jobs-title" className="flex min-w-0 flex-col gap-2">
      <h2 id="gen-jobs-title" className="sr-only">
        진행 목록
      </h2>

      {(notice || error) && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-alert/30 bg-alert/8 px-3 py-2 text-[13px] leading-5 break-keep text-text">
          <CircleAlert size={16} className="mt-0.5 shrink-0 text-alert" aria-hidden /> {notice ?? `목록을 불러오지 못했어요. ${error}`}
        </p>
      )}

      {rows === null && !error && <p className="text-[13px] text-text-muted">불러오는 중…</p>}
      {rows !== null && all.length === 0 && <EmptyJobs run={run} />}

      {rows !== null && (
        <div className="flex items-center gap-2">
          <GenListTabs value={listTab} onChange={onListTab} active={active.length} done={finished.length} unreadDone={hasUnreadDone(finished, read)} />
          <span className="flex-1" />
          <GenRefreshButton fetchedAt={fetchedAt} refreshing={refreshing} onRefresh={onRefresh} />
        </div>
      )}

      {rows !== null && all.length > 0 && (
        <div role="tabpanel" id={LIST_PANEL_ID} aria-labelledby={LIST_TAB_ID[listTab]} className="flex min-w-0 flex-col gap-2">
          {listTab === 'active' && active.length === 0 && <IdleLine run={run} />}
          {listTab === 'done' && finished.length === 0 && <p data-testid="gen-done-empty" className="flex h-9 items-center px-3 text-[13px] font-bold text-text-muted">완료된 작업이 없어요</p>}
          {listTab === 'done' && finished.length > 0 && (
            <div className="flex h-9 items-center px-1">
              <span className="flex-1" />
              <button
                type="button"
                data-testid="gen-seen-all"
                onClick={() => void clearAll()}
                disabled={clearing}
                className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-[13px] font-bold text-text-muted transition-colors duration-150 outline-none hover:bg-brand/[0.06] hover:text-brand focus-visible:ring-4 focus-visible:ring-brand/30 disabled:opacity-50"
              >
                <Check size={15} aria-hidden /> 비우기
              </button>
            </div>
          )}
          <ul className="flex flex-col gap-2 py-[3px]">
            <AnimatePresence initial={false}>{(listTab === 'active' ? active : finished).map(card)}</AnimatePresence>
          </ul>
        </div>
      )}
    </section>
  )
}


function StateBadge({ state }: { state: Exclude<CardState, 'live' | 'done'> }) {
  const Ico = state === 'failed' ? TriangleAlert : state === 'deleted' ? Trash2 : X
  const tone = state === 'failed' ? 'bg-caution text-white' : 'bg-text-muted text-white'
  return (
    <span aria-hidden data-testid="state-badge" className={cx('absolute -right-1 -bottom-1 inline-flex size-4 items-center justify-center rounded-full ring-2 ring-white', tone)}>
      <Ico size={9} strokeWidth={3} />
    </span>
  )
}

const STAGE_TONE: Record<StageBadge['tone'], string> = {
  run: 'text-brand',
  wait: 'text-text-muted',
  done: 'text-brand',
  fail: 'text-alert',
  cancel: 'text-text-muted',
}
const BAR_END: Record<Exclude<CardState, 'live'>, string> = {
  done: 'bg-brand-gradient',
  failed: 'bg-caution/70',
  canceled: 'bg-line-strong',
  deleted: 'bg-line-strong',
}

/** 진행 막대 오른쪽 두 줄. 폭을 고정하고 넘치면 줄임표라 글자가 바뀌어도 막대 길이는 그대로다. 읽어 주는 글은 카드의 role=status 하나라 여기는 숨긴다 */
function StageText({ stage }: { stage: StageBadge }) {
  return (
    <span aria-hidden data-testid="gen-stage" data-tone={stage.tone} className="flex w-[92px] shrink-0 flex-col">
      <span className="flex h-5 items-baseline gap-1 overflow-hidden">
        <span
          key={stage.top}
          data-testid={stage.top === '삭제됨' ? 'deleted-badge' : 'gen-stage-top'}
          className={cx('fade-in tnum min-w-0 truncate font-mono text-[18px] leading-5 font-extrabold tracking-[-0.02em]', STAGE_TONE[stage.tone], !stage.num && 'font-sans text-[15px]')}
        >
          {stage.top}
        </span>
        {stage.retry && (
          <span data-testid="gen-stage-retry" className="shrink-0 text-[11px] leading-4 font-bold text-caution">
            {stage.retry}
          </span>
        )}
      </span>
      <span data-testid="gen-stage-name" title={stage.name} className="block h-4 w-full truncate text-[12px] leading-4 font-bold text-text">
        {stage.name}
      </span>
    </span>
  )
}

const COST_COLOR: Record<CostLevel, string> = { base: 'text-text', caution: 'text-caution', alert: 'text-alert', stopped: 'text-alert font-extrabold' }

/** 비용: 상한이 있으면 비율로 색을 바꾼다. 80% 이상이면 색만으로 알리지 않게 아이콘과 툴팁 글도 붙인다 */
function CostText({ job, cost }: { job: JobRow; cost: string | null }) {
  const view = costView(job)
  if (!cost) return null
  const warn = view.level === 'alert' || view.level === 'stopped'
  return (
    <span data-testid="job-cost" data-level={view.level} title={view.title ?? undefined} className={cx('inline-flex shrink-0 items-center gap-0.5 font-mono font-semibold', COST_COLOR[view.level])}>
      {warn && <TriangleAlert size={11} aria-hidden />}
      {cost}
      {view.level === 'stopped' && <span className="font-sans text-[11px]">상한</span>}
    </span>
  )
}

function JobCard({
  job,
  on,
  unread,
  ago,
  busy,
  run,
  onSelect,
  onCancel,
  onClear,
}: {
  job: JobRow
  on: boolean
  unread: boolean
  ago: string | null
  busy: boolean
  run: boolean
  onSelect: () => void
  onCancel: () => void
  onClear: () => void
}) {
  const v = jobViewOf(job)
  const stage = stageBadge(job)
  const title = job.topic?.trim() || '주제를 정하는 중'
  const cost = job.status === 'QUEUED' || job.costUsd == null || !Number.isFinite(job.costUsd) ? null : fmtUsd(job.costUsd)
  const state = cardState(job)
  const ended = state !== 'live'
  const running = job.status === 'RUNNING' && !job.waitingBatch
  const Icon = job.track ? TRACK_ICON[job.track] : Layers
  const trackName = job.track === 'BIZ' ? '비개발' : job.track === 'DEV' ? '개발' : '자동 생성'
  const batch = job.mode === 'BATCH'
  const plan = job.status === 'RUNNING' ? stepPlanOf(job) : null
  const [fill, setFill] = useState(0)
  const pct = job.status === 'RUNNING' ? jobFill(job.step, fill) : fill
  if (pct !== fill) setFill(pct)
  const tone = job.track ? TRACK_TONE[job.track] : null
  const waiting = job.status === 'RUNNING' && job.waitingBatch
  const metaChips = (
    <>
      {job.minutes ? (
        <span className={cx(CHIP, MIN_CHIP[job.minutes] ?? CHIP_NEUTRAL)}>
          <span className="font-mono">{job.minutes}</span>분
        </span>
      ) : null}
      <span className={cx(CHIP, batch ? MODE_CHIP.BATCH : MODE_CHIP.LIVE)}>
        {batch ? <Coins size={11} aria-hidden /> : <Zap size={11} aria-hidden />}
        {batch ? '절약' : '즉시'}
      </span>
    </>
  )

  const wasLive = useRef(state === 'live')
  const [justEnded, setJustEnded] = useState(false)
  useEffect(() => {
    if (wasLive.current && ended) setJustEnded(true)
    wasLive.current = !ended
  }, [ended])

  return (
    <motion.li
      layout={run ? 'position' : false}
      initial={run ? { opacity: 0, y: -6 } : false}
      animate={{ opacity: 1, y: 0 }}
      exit={run ? { opacity: 0, x: -24, scale: 0.96, transition: { duration: 0.22 } } : undefined}
      transition={springs.gentle}
      data-testid="gen-job"
      data-state={state}
      data-unread={unread || undefined}
      className={cx('group/card relative isolate overflow-hidden rounded-xl border transition-[border-color,box-shadow,opacity] duration-200 motion-reduce:transition-none', CARD[state], on && CARD_SELECTED)}
    >
      {run && justEnded && (
        <motion.span
          aria-hidden
          initial={{ opacity: 0.8, x: '-60%' }}
          animate={{ opacity: 0, x: '60%' }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
          onAnimationComplete={() => setJustEnded(false)}
          className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(100deg,transparent_20%,rgb(139_92_246/0.22)_45%,rgb(47_91_234/0.2)_55%,transparent_80%)]"
        />
      )}
      {unread && (
        <span aria-hidden data-testid="unread-dot" className="absolute top-2.5 right-[52px] flex size-2">
          {run && <span className="absolute inline-flex size-full animate-[ping_1.4s_ease-out_2] rounded-full bg-brand/60" />}
          <span className="relative inline-flex size-2 rounded-full bg-brand-gradient shadow-[0_0_8px_rgb(108_71_255/0.8)]" />
        </span>
      )}
      <div className="flex items-start">
        <button
          type="button"
          onClick={onSelect}
          aria-pressed={on}
          aria-current={on ? 'true' : undefined}
          aria-label={`${title} 자세히 보기${unread ? ', 완료됨' : ''}`}
          title={[trackName, plan?.label ?? v.label, plan?.detail ?? v.sub].filter(Boolean).join(', ')}
          className="flex min-w-0 flex-1 items-start gap-2.5 px-3 py-2.5 text-left outline-none hover:bg-brand/[0.025] focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:ring-inset"
        >
          <span className="flex w-8 shrink-0 flex-col items-center gap-1.5">
            <span className="relative inline-flex size-8 shrink-0">
              <span
                aria-hidden
                className={cx(
                  'relative inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-[10px] ring-1',
                  running ? cx('text-white ring-white/30', tone ? tone.run : 'bg-brand-gradient shadow-[0_6px_16px_-6px_rgb(108_71_255/0.7)]') : tone ? cx(tone.tile, tone.ring) : 'bg-brand-dim text-brand ring-brand/30',
                  (state === 'canceled' || state === 'deleted') && 'opacity-60',
                )}
              >
                <Icon size={16} />
              </span>
              {state === 'failed' || state === 'canceled' || state === 'deleted' ? <StateBadge state={state} /> : null}
            </span>
            <GenStatusIcon kind={statusKindOf(job)} attempt={plan?.attempt ?? 1} />
          </span>

          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span
              className={cx(
                'block min-w-0 truncate pr-3 text-[14px] leading-5 font-extrabold tracking-[-0.01em]',
                state === 'deleted' ? 'text-text-faint line-through decoration-text-faint/60' : state === 'canceled' ? 'text-text-muted' : 'text-text',
              )}
            >
              {title}
            </span>

            <span role="status" className="sr-only">
              {v.label}
            </span>
            <span className="flex min-w-0 items-center gap-3">
              {state === 'live' && plan ? (
                <GenPlanBar plan={plan} dim={waiting} bar={tone ? tone.bar : 'bg-brand-gradient'} />
              ) : (
                <span aria-hidden className="flex h-3 min-w-0 flex-1 overflow-hidden rounded-full bg-line-strong/50">
                  <span
                    className={cx(
                      'block h-full w-full origin-left rounded-full transition-transform duration-500 ease-out motion-reduce:transition-none',
                      state === 'live' ? cx('gen-shimmer', tone ? tone.bar : 'bg-brand-gradient', waiting ? 'opacity-60' : job.status === 'QUEUED' && 'opacity-40') : BAR_END[state],
                    )}
                    data-testid="gen-bar"
                    style={{ transform: `scaleX(${job.status === 'QUEUED' || ended ? 1 : pct})` }}
                  />
                </span>
              )}
              <StageText stage={stage} />
            </span>

            <span className="tnum flex min-w-0 items-center gap-1.5 text-[12px] leading-4 font-semibold text-text-muted">
              <span className="flex min-w-0 shrink items-center gap-1 overflow-hidden">{metaChips}</span>
              <CostText job={job} cost={cost} />
              {ended && ago && (
                <span data-testid="job-ago" className="ml-auto shrink-0">
                  {ago}
                </span>
              )}
            </span>
            {v.sub && (
              <span className={cx(v.tone === 'wait' ? 'text-[12px] leading-4 font-semibold break-keep text-text-muted' : 'sr-only')}>{v.sub}</span>
            )}
          </span>
        </button>
        {ended && (
          <button
            type="button"
            onClick={onClear}
            data-testid="gen-clear-one"
            aria-label={`${title} 목록에서 비우기`}
            title="목록에서 비우기"
            className="mt-0.5 mr-1 inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-text-muted transition-[color,background-color,opacity] duration-150 outline-none hover:bg-alert/10 hover:text-alert focus-visible:opacity-100 focus-visible:ring-4 focus-visible:ring-brand/30 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/card:opacity-100"
          >
            <X size={14} aria-hidden />
          </button>
        )}
        {canCancel(job) && (
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label={`${title} 취소`}
            title="취소"
            className="mt-0.5 mr-1 inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-text-muted transition-colors duration-150 outline-none hover:bg-alert/10 hover:text-alert focus-visible:ring-4 focus-visible:ring-brand/30 disabled:opacity-50"
          >
            <X size={14} aria-hidden />
          </button>
        )}
      </div>
    </motion.li>
  )
}

function EmptyJobs({ run }: { run: boolean }) {
  return (
    <motion.div
      data-testid="gen-empty"
      initial={run ? { opacity: 0, y: 6 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={springs.snappy}
      className="flex flex-col items-center gap-3 rounded-2xl bg-[radial-gradient(120%_90%_at_50%_0%,rgb(108_71_255/0.07),transparent_70%)] px-5 pt-8 pb-6 text-center"
    >
      <span className="relative grid size-12 place-items-center rounded-2xl">
        <span aria-hidden className="method-flow-glow absolute inset-1 rounded-2xl opacity-40" />
        <span aria-hidden className="method-flow absolute inset-0 rounded-2xl" />
        <span className="relative grid size-[44px] place-items-center rounded-[14px] bg-white text-brand">
          <Sparkles size={20} aria-hidden />
        </span>
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-[15px] font-extrabold break-keep text-text">아직 만드는 과제가 없어요</p>
        <p className="text-[13px] leading-5 font-semibold break-keep text-text-muted">과제를 만들면 여기서 진행 단계를 볼 수 있어요.</p>
      </div>
      <Link
        to="/console/tasks/new"
        className="group inline-flex h-9 items-center gap-1 rounded-lg px-3 text-[13px] font-bold text-brand transition-colors duration-150 outline-none hover:bg-brand/[0.06] focus-visible:ring-4 focus-visible:ring-brand/30"
      >
        과제 만들기 <ArrowRight size={15} aria-hidden className="transition-transform duration-150 group-hover:translate-x-0.5" />
      </Link>
    </motion.div>
  )
}

function IdleLine({ run }: { run: boolean }) {
  return (
    <motion.p
      data-testid="gen-idle"
      initial={run ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      className="flex h-9 items-center gap-2 rounded-xl bg-brand/[0.04] px-3 text-[13px] font-bold text-text-muted"
    >
      <span aria-hidden className="size-2 rounded-full bg-brand-gradient opacity-60" />
      지금 진행 중인 작업은 없어요
    </motion.p>
  )
}
