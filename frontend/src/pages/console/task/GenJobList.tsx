// 만드는 중인 과제 목록 (왼쪽, 좁고 촘촘하게). 작업 하나마다 카드 하나, 한 줄 목록 안에서 위치만 바뀐다.
// 위: 진행 중(대기·진행). 그 아래 '완료됨' 머리줄과 아직 확인하지 않은 끝난 작업(완료·실패·취소·삭제됨)이 알림처럼 붙는다.
// 끝난 작업은 열어 봐도 남는다(열면 안 읽음 점만 꺼짐). 카드마다 X, '완료됨' 머리줄의 '비우기'로 직접 비울 때만 목록에서 빠진다(부모가 seen·seen-all API 를 부른다).
// 작업이 끝나면 카드가 진행 중 무리에서 '완료됨' 쪽으로 미끄러져 내려가며 한 번 빛나고, 비워서 빠질 때는 옆으로 흐려지며 나간다.
// 움직임 줄이기: 미끄러짐·빛·점 맥박이 꺼지고 바로 바뀐다. 새로고침 버튼은 '진행 중' 머리줄 오른쪽(GenRefreshButton)에 있다.
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, CircleAlert, Clock, Coins, Layers, Sparkles, Trash2, TriangleAlert, X, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { TRACK_TONE } from './trackTone'
import { CHIP, CHIP_NEUTRAL, MIN_CHIP, MODE_CHIP } from './genChips'
import { TRACK_ICON } from '../../../components/domainIcons'
import { cx } from '../../../components/cx'
import { canCancel, cancelErrorMessage, fmtClock, fmtUsd, jobFill, jobViewOf, taskGenApi, taskGone, type JobRow } from '../../../data/taskGen'
import { agoLabel, isEnded } from '../../../data/taskGenJobs'
import { useNow } from '../format'
import { GenRefreshButton } from './GenRefreshButton'
import { springs, useShouldAnimate } from '../../../lib/motion'

const isLive = (j: Pick<JobRow, 'status'>) => j.status === 'QUEUED' || j.status === 'RUNNING'
const at = (j: JobRow) => (j.createdAt ? Date.parse(j.createdAt) || 0 : 0)
const endAt = (j: JobRow) => (j.finishedAt ? Date.parse(j.finishedAt) || 0 : at(j))

/** 카드 상태: live = 대기·진행, done = 완료, failed = 실패, canceled = 취소, deleted = 만든 과제가 삭제됨 */
type CardState = 'live' | 'done' | 'failed' | 'canceled' | 'deleted'
const cardState = (j: JobRow): CardState =>
  isLive(j) ? 'live' : j.status === 'FAILED' ? 'failed' : j.status === 'CANCELED' ? 'canceled' : taskGone(j) ? 'deleted' : 'done'

/** 모두 흰 카드. 진행 중은 아주 옅은 그림자만(타일 빛·진행 막대로 구분), 삭제됨은 점선·흐림 */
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
  /** 열어 본 끝난 작업(안 읽음 점을 끈다) */
  read: ReadonlySet<string>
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
  // 진행 중은 먼저 만든 순서(= 대기 순서), 끝난 것은 최근에 끝난 것이 위
  const active = all.filter(isLive).sort((a, b) => at(a) - at(b))
  const finished = all.filter((j) => !isLive(j)).sort((a, b) => endAt(b) - endAt(a))
  const unread = (j: JobRow) => isEnded(j.status) && !read.has(j.jobId)
  const unreadCount = finished.filter(unread).length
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

      {/* '진행 중' 머리줄: '완료됨' 머리줄과 같은 모양. 오른쪽에 새로고침. 진행 중 작업이 없어도 머리줄(개수 없음)은 남아 새로고침에 닿을 수 있다 */}
      {rows !== null && (
        <div data-testid="gen-summary" className="flex h-9 items-center gap-2 px-1">
          <span className="text-[13px] font-extrabold text-text">진행 중</span>
          {active.length > 0 && (
            <span className="tnum inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-gradient px-1.5 font-mono text-[11px] leading-none font-bold text-white shadow-[0_4px_10px_-4px_rgb(108_71_255/0.7)]">
              {active.length}
            </span>
          )}
          <span className="flex-1" />
          <GenRefreshButton fetchedAt={fetchedAt} refreshing={refreshing} onRefresh={onRefresh} />
        </div>
      )}

      {rows !== null && all.length > 0 && active.length === 0 && <IdleLine run={run} />}

      {/* 한 목록 안에서 진행 중 → 머리줄 → 완료됨 순서. 끝나면 같은 카드가 자리만 옮긴다(layout). 선택 ring 이 잘리지 않게 3px 여백 */}
      {all.length > 0 && (
        <ul className="flex flex-col gap-2 py-[3px]">
          <AnimatePresence initial={false}>
            {active.map(card)}
            {finished.length > 0 && (
              <motion.li
                key="ended-head"
                layout={run ? 'position' : false}
                initial={run ? { opacity: 0 } : false}
                animate={{ opacity: 1 }}
                exit={run ? { opacity: 0 } : undefined}
                transition={springs.snappy}
                data-testid="gen-ended-head"
                className={cx('flex h-9 items-center gap-2 px-1', active.length > 0 && 'mt-2')}
              >
                <span className="text-[13px] font-extrabold text-text">완료됨</span>
                {unreadCount > 0 && (
                  <span className="tnum inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-gradient px-1.5 font-mono text-[11px] leading-none font-bold text-white shadow-[0_4px_10px_-4px_rgb(108_71_255/0.7)]">
                    {unreadCount}
                  </span>
                )}
                <span className="flex-1" />
                {finished.length > 0 && (
                  <button
                    type="button"
                    data-testid="gen-seen-all"
                    onClick={() => void clearAll()}
                    disabled={clearing}
                    className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-[13px] font-bold text-text-muted transition-colors duration-150 outline-none hover:bg-brand/[0.06] hover:text-brand focus-visible:ring-4 focus-visible:ring-brand/30 disabled:opacity-50"
                  >
                    <Check size={15} aria-hidden /> 비우기
                  </button>
                )}
              </motion.li>
            )}
            {finished.map(card)}
          </AnimatePresence>
        </ul>
      )}
    </section>
  )
}


/** 끝난 작업의 상태 배지: 타일 모서리에 붙는 작은 동그라미. 완료는 따로 표시하지 않는다(완료됨 목록에 있으니까) */
function StateBadge({ state }: { state: Exclude<CardState, 'live' | 'done'> }) {
  const Ico = state === 'failed' ? TriangleAlert : state === 'deleted' ? Trash2 : X
  const tone = state === 'failed' ? 'bg-caution text-white' : 'bg-text-muted text-white'
  return (
    <span aria-hidden data-testid="state-badge" className={cx('absolute -right-1 -bottom-1 inline-flex size-4 items-center justify-center rounded-full ring-2 ring-white', tone)}>
      <Ico size={9} strokeWidth={3} />
    </span>
  )
}

/** 작업 카드 한 장. 진행 중: [직군 타일] 주제 / 분 · 방식 · 상태 · 비용 / 진행 막대 / 취소. 끝남: [상태 타일] 주제 / 상태 · 방식 · 비용 … 끝난 시각, 안 읽음 점 */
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
  const title = job.topic?.trim() || '주제를 정하는 중'
  const cost = job.status === 'QUEUED' || job.costUsd == null || !Number.isFinite(job.costUsd) ? null : fmtUsd(job.costUsd)
  const state = cardState(job)
  const ended = state !== 'live'
  const running = job.status === 'RUNNING' && !job.waitingBatch
  const Icon = job.track ? TRACK_ICON[job.track] : Layers
  const trackName = job.track === 'BIZ' ? '비개발' : job.track === 'DEV' ? '개발' : '자동 생성'
  const batch = job.mode === 'BATCH'
  const deadline = batch ? fmtClock(job.deadlineAt) : null
  // 진행 막대 채움은 단계 순서대로 늘기만 한다. 결과 대기(절약 모드) 중에도 채움은 그대로 두고 빛만 옅게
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
      {batch && deadline && !ended && (
        <span className={cx(CHIP, CHIP_NEUTRAL, 'font-mono')}>
          <Clock size={11} aria-hidden />~{deadline}
        </span>
      )}
    </>
  )

  // 보는 동안 진행 중 → 끝남으로 바뀌면 한 번 빛난다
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
          title={[trackName, v.label, v.sub].filter(Boolean).join(' · ')}
          className="flex min-w-0 flex-1 flex-col gap-1.5 px-3 py-2.5 text-left outline-none hover:bg-brand/[0.025] focus-visible:ring-4 focus-visible:ring-brand/30 focus-visible:ring-inset"
        >
          <span className="flex items-center gap-2.5 pr-3">
            {/* 직군 아이콘 타일: 도는 작업은 그라데이션 + 빛, 대기는 브랜드 틴트, 끝난 작업은 빛 없는 정적 타일(+ 실패·취소·삭제는 모서리 배지) */}
            <span className="relative inline-flex size-8 shrink-0">
              <span
                aria-hidden
                className={cx(
                  'relative inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-[10px] ring-1',
                  running ? cx('gen-shimmer text-white ring-white/30', tone ? tone.run : 'bg-brand-gradient shadow-[0_6px_16px_-6px_rgb(108_71_255/0.7)]') : tone ? cx(tone.tile, tone.ring) : 'bg-brand-dim text-brand ring-brand/30',
                  (state === 'canceled' || state === 'deleted') && 'opacity-60',
                )}
              >
                <Icon size={16} />
              </span>
              {state === 'failed' || state === 'canceled' || state === 'deleted' ? <StateBadge state={state} /> : null}
            </span>
            <span
              className={cx(
                'min-w-0 flex-1 truncate text-[14px] leading-5 font-extrabold tracking-[-0.01em]',
                state === 'deleted' ? 'text-text-faint line-through decoration-text-faint/60' : state === 'canceled' ? 'text-text-muted' : 'text-text',
              )}
            >
              {title}
            </span>
          </span>

          {ended ? (
            <span className="tnum flex min-w-0 items-center gap-2 pl-[42px] text-[12px] leading-4 font-bold text-text-muted">
              {state === 'deleted' ? (
                <span data-testid="deleted-badge" className="inline-flex h-5 shrink-0 items-center gap-1 rounded-full border border-line-strong px-1.5 text-[11px] text-text-muted">
                  삭제됨
                </span>
              ) : (
                <span role="status" className={cx('shrink-0', state === 'failed' ? 'text-caution' : state === 'done' ? 'text-brand' : 'text-text-muted')}>
                  {v.label}
                </span>
              )}
              <span className="flex min-w-0 shrink items-center gap-1 overflow-hidden">{metaChips}</span>
              {cost && (
                <span data-testid="job-cost" className="shrink-0 font-mono font-semibold text-text-faint">
                  {cost}
                </span>
              )}
              {ago && (
                <span data-testid="job-ago" className="ml-auto shrink-0 font-semibold text-text-faint">
                  {ago}
                </span>
              )}
            </span>
          ) : (
            <span className="tnum flex min-w-0 items-center gap-1 pl-[42px] text-[12px] leading-4 font-bold text-text-muted">
              <span className="flex min-w-0 shrink items-center gap-1 overflow-hidden">{metaChips}</span>
              {/* key 가 바뀌면 상태 글이 새로 들어오며 한 번 부드럽게 나타난다. 결과를 기다리는 중에는 글 없이 진행 막대 빛으로만 보인다 */}
              <span key={v.label} role="status" className={cx('fade-in ml-auto min-w-0 shrink-0 truncate', waiting && 'sr-only')}>
                {v.label}
              </span>
              {cost && (
                <span data-testid="job-cost" className="shrink-0 font-mono font-semibold text-text-faint">
                  {cost}
                </span>
              )}
            </span>
          )}
          {v.sub && <span className="sr-only">{v.sub}</span>}

          {/* 진행 막대: 진행 중에만. 단계 기준으로 채우고(transform 으로만 움직임), 대기·절약 모드 대기는 빛만 지나간다 */}
          {state === 'live' && (
            <span aria-hidden className="ml-[42px] h-1 overflow-hidden rounded-full bg-line-strong/50">
              <span
                className={cx(
                  'gen-shimmer block h-full origin-left rounded-full transition-transform duration-500 ease-out motion-reduce:transition-none',
                  tone ? tone.bar : 'bg-brand-gradient',
                  waiting ? 'opacity-60' : job.status === 'QUEUED' && 'opacity-40',
                )}
                data-testid="gen-bar"
                style={{ transform: `scaleX(${job.status === 'QUEUED' ? 1 : pct})` }}
              />
            </span>
          )}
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

/** 작업이 하나도 없을 때: 흐르는 그라데이션 테두리 아이콘 + 짧은 안내 + 과제 만들기 링크. 한 번 떠오르며 나타난다 */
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

/** 끝난 작업만 있을 때: 진행 중 자리에 남는 한 줄. 쉬는 점 + 안내 */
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
