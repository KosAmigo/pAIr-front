import { useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import {
  ArrowLeft,
  CircleAlert,
  CircleCheck,
  Clock,
  Coins,
  Layers,
  Eye,
  FileText,
  ListChecks,
  Lock,
  Paperclip,
  ShieldCheck,
  SquareCode,
  Trash2,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { cx } from '../../../components/cx'
import { TRACK_ICON, USAGE_ICON } from '../../../components/domainIcons'
import { ButtonLink } from '../../../components/ui'
import { queryKeys } from '../../../data/queryKeys'
import {
  canCancel,
  cancelErrorMessage,
  costLabel,
  countChecks,
  fmtClock,
  stepPlanOf,
  genDetail,
  jobViewOf,
  reviewHref,
  taskGenApi,
  taskGone,
  toGenStep,
  type GenTrack,
  type JobRow,
  type TaskGenJob,
} from '../../../data/taskGen'
import { contentSections, isEnded } from '../../../data/taskGenJobs'
import { queryClient } from '../../../queryClient'
import { CheckTable } from './CheckTable'
import { GenLanguageTabs } from './GenLanguageTabs'
import { CHIP, CHIP_NEUTRAL, MIN_CHIP, MODE_CHIP } from './genChips'
import { TONE } from './formConsts'
import { GenStatusLine, GenStepIcons } from './GenStepper'
import { GenPlanSteps } from './GenPlanSteps'
import { GenTabs, type GenTabItem } from './GenTabs'
import { SectionBody, TabPanel } from './GenTabPanel'
import { rise } from './genShared'
import { TRACK_TONE } from './trackTone'
import { useGenJobDetail } from './useGenJobDetail'
import { refreshGenJobs } from './useGenJobs'

const TAB_ICON: Record<string, LucideIcon> = {
  blueprint: Layers,
  writing: FileText,
  code: SquareCode,
  questions: ListChecks,
  answer: CircleCheck,
  fillers: Paperclip,
  checks: ShieldCheck,
}

export function GenJobDetail({
  jobId,
  row,
  tab: tabParam,
  onTab,
  onBack,
}: {
  jobId: string
  row: JobRow | null
  tab: string | null
  onTab: (t: string) => void
  onBack: () => void
}) {
  const detail = useGenJobDetail(jobId)
  const job: (TaskGenJob & Partial<JobRow>) | null = detail?.job ? { ...row, ...detail.job } : row
  const content = detail?.content ?? null
  const form = content?.form
  const track: GenTrack | null = form?.track ?? job?.track ?? null
  const topic = form?.topic?.trim() || job?.topic?.trim() || '주제를 정하는 중'
  const trap = form?.trap?.trim() || job?.trap?.trim() || null
  const minutes = form?.minutes ?? job?.minutes ?? null
  const usage = form?.usage ?? job?.usage ?? null
  const mode = form?.mode ?? job?.mode ?? null
  const v = job ? jobViewOf({ ...job, jobId, checks: job.checks ?? [] } as JobRow) : null
  const cost = job ? costLabel(job) : null
  const sections = contentSections(content, track)
  const TrackIcon = track ? TRACK_ICON[track] : null
  const tone = track ? TRACK_TONE[track] : null
  const checks = job?.checks ?? []
  const n = countChecks(checks)
  const ids = [...sections.map((x) => x.key as string), 'checks']
  const tab = tabParam && ids.includes(tabParam) ? tabParam : n.fail > 0 ? 'checks' : ids[0]
  const idx = ids.indexOf(tab)
  const [nav, setNav] = useState({ idx, dir: 1 })
  if (nav.idx !== idx) setNav({ idx, dir: idx > nav.idx ? 1 : -1 })
  const running = job?.status === 'RUNNING' && !job.waitingBatch
  const firstPending = sections.find((x) => !x.ready)?.key
  const items: GenTabItem[] = [
    ...sections.map((x) => ({
      id: x.key,
      icon: TAB_ICON[x.key],
      pending: !x.ready,
      working: running && x.key === firstPending,
      label: (
        <>
          {x.title}
          {x.adminOnly && <Lock size={12} aria-label="검수용" className="order-first shrink-0 text-caution" />}
        </>
      ),
    })),
    {
      id: 'checks',
      icon: TAB_ICON.checks,
      label: (
        <>
          자동 확인
          {checks.length > 0 && (
            <span className={cx('tnum font-mono text-[12px]', n.fail > 0 ? 'text-alert' : n.warn > 0 ? 'text-caution' : 'text-signal')}>
              {n.pass}/{checks.length}
            </span>
          )}
          {n.fail > 0 && <span aria-hidden className="size-1.5 rounded-full bg-alert" />}
        </>
      ),
    },
  ]
  const section = sections.find((x) => x.key === tab)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const gone = !!job && taskGone(job)
  const prog = progressOf(job, track ?? 'DEV', gone)
  const plan = job?.status === 'RUNNING' ? stepPlanOf(job) : null
  const batch = mode === 'BATCH'
  const deadline = batch && job && !['DONE', 'FAILED', 'CANCELED'].includes(job.status) ? fmtClock(job.deadlineAt) : null

  const cancel = async () => {
    setBusy(true)
    setNotice(null)
    try {
      await taskGenApi.cancel(jobId)
    } catch (e) {
      setNotice(cancelErrorMessage(e))
    } finally {
      setBusy(false)
      void queryClient.invalidateQueries({ queryKey: queryKeys.genJobDetail(jobId) })
      void refreshGenJobs()
    }
  }

  return (
    <section aria-label="작업 상세" className="flex min-w-0 flex-col gap-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex h-10 w-fit items-center gap-1.5 rounded-lg px-2 text-[14px] font-semibold text-text-muted outline-none hover:text-text focus-visible:ring-4 focus-visible:ring-brand/30 lg:hidden"
      >
        <ArrowLeft size={16} aria-hidden /> 목록으로
      </button>

      {detail?.error && !detail.job && !row && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-alert/30 bg-alert/8 px-4 py-3 text-[14px] leading-6 break-keep text-text"
        >
          <CircleAlert size={18} className="mt-0.5 shrink-0 text-alert" aria-hidden /> 작업을 불러오지 못했어요. {detail.error}
        </p>
      )}

      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:flex-nowrap">
          {TrackIcon && (
            <span
              title={track === 'DEV' ? '개발' : '비개발'}
              className={cx(
                'inline-flex size-10 shrink-0 items-center justify-center rounded-xl ring-1',
                tone ? cx(tone.tile, tone.ring) : 'bg-brand-dim text-brand ring-brand/30',
              )}
            >
              <TrackIcon size={20} aria-hidden />
            </span>
          )}
          <h2
            title={topic}
            className="min-w-0 flex-1 basis-32 truncate sm:basis-0 text-[20px] leading-7 font-extrabold tracking-[-0.02em] text-text"
          >
            {topic}
          </h2>
          {job && !plan && <GenStepIcons job={job} step={prog.step} retried={prog.retried} gone={gone} />}
          <div className="flex min-h-10 shrink-0 items-center justify-end gap-2 lg:w-[232px]">
            {job && canCancel(job) && (
              <button
                type="button"
                onClick={() => void cancel()}
                disabled={busy}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line-strong px-3.5 text-[14px] font-bold text-text-muted transition-colors duration-150 outline-none hover:border-alert/50 hover:bg-alert/8 hover:text-alert focus-visible:ring-4 focus-visible:ring-brand/30 disabled:opacity-50"
              >
                <X size={15} aria-hidden /> 취소
              </button>
            )}
            {job?.status === 'DONE' && job.taskCode && !job.taskDeleted && (
              <>
                <ButtonLink to={`/console/tasks/${encodeURIComponent(job.taskCode)}/preview`} variant="secondary">
                  <Eye size={16} aria-hidden /> 미리보기
                </ButtonLink>
                <ButtonLink to={reviewHref(job.taskCode)} variant="primary">
                  검수하기
                </ButtonLink>
              </>
            )}
          </div>
        </div>

        {notice && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-alert/30 bg-alert/8 px-3 py-2 text-[13px] leading-5 break-keep text-text"
          >
            <CircleAlert size={16} className="mt-0.5 shrink-0 text-alert" aria-hidden /> {notice}
          </p>
        )}

        <ul aria-label="만들 때 정한 내용" className="flex min-h-7 flex-wrap items-center gap-1.5">
          {v && (
            <li
              key={v.label}
              className={cx('fade-in inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[13px] font-bold', TONE[v.tone])}
            >
              {v.tone === 'run' && (
                <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none" />
              )}
              {v.label}
            </li>
          )}
          {minutes ? (
            <li className={cx(CHIP, MIN_CHIP[minutes] ?? CHIP_NEUTRAL)}>
              <span className="font-mono">{minutes}</span>분
            </li>
          ) : null}
          {mode ? (
            <li className={cx(CHIP, batch ? MODE_CHIP.BATCH : MODE_CHIP.LIVE)}>
              {batch ? <Coins size={11} aria-hidden /> : <Zap size={11} aria-hidden />}
              {batch ? '절약' : '즉시'}
            </li>
          ) : null}
          {usage ? (
            <li className={cx(CHIP, CHIP_NEUTRAL)}>
              {usage === 'LIVE' ? <USAGE_ICON.LIVE size={11} aria-hidden /> : <USAGE_ICON.SELF size={11} aria-hidden />}
              {usage === 'LIVE' ? '실전' : '자가진단'}
            </li>
          ) : null}
          {deadline && (
            <li className={cx(CHIP, CHIP_NEUTRAL, 'font-mono')}>
              <Clock size={11} aria-hidden />
              마감 {deadline}
            </li>
          )}
          {cost && (
            <li data-testid="detail-cost" className="tnum ml-auto font-mono text-[13px] font-semibold text-text-faint">
              {cost}
            </li>
          )}
        </ul>

        {plan && <GenPlanSteps plan={plan} />}
        {job && !plan && <GenStatusLine job={job} step={prog.step} track={track ?? 'DEV'} detail={prog.detail} message={prog.message} />}
      </header>

      <div>
        <GenTabs items={items} value={tab} onChange={onTab} />
        <div aria-hidden className="mx-1 h-px bg-line" />
      </div>

      <TabPanel id={tab} dir={nav.dir}>
        {tab === 'checks' ? (
          checks.length > 0 ? (
            <motion.div variants={rise}>
              <CheckTable checks={checks} />
            </motion.div>
          ) : (
            <motion.p variants={rise} className="flex min-h-24 items-center justify-center text-[15px] font-semibold text-text-faint">
              아직 자동 확인을 하지 않았어요.
            </motion.p>
          )
        ) : (
          <>
            {tab === 'blueprint' && trap && (
              <motion.p variants={rise} className="text-[15px] leading-7 break-keep text-text">
                <span className="mr-2 inline-flex h-5 items-center rounded-full bg-caution/15 px-2 align-middle text-[12px] font-bold text-caution">
                  함정
                </span>
                {trap}
              </motion.p>
            )}
            {detail?.contentError && !content && (
              <p className="text-[13px] break-keep text-text-muted">만들어진 내용을 아직 불러오지 못했어요.</p>
            )}
            {section && track === 'DEV' && (section.key === 'code' || section.key === 'answer') ? (
              <GenLanguageTabs
                taskCode={job?.taskCode ?? null}
                part={section.key === 'code' ? 'code' : 'answer'}
                ended={isEnded(job?.status)}
              >
                <SectionBody s={section} working={running && section.key === firstPending} />
              </GenLanguageTabs>
            ) : (
              section && <SectionBody s={section} working={running && section.key === firstPending} />
            )}
          </>
        )}
      </TabPanel>
    </section>
  )
}

function progressOf(job: (TaskGenJob & Partial<JobRow>) | null, track: GenTrack, gone: boolean) {
  const retried = job?.step === '다시 생성 중'
  const step = toGenStep(job?.step ?? null, retried)
  if (!job) return { step, retried, detail: null as string | null, message: undefined as ReactNode }
  if (job.status === 'RUNNING')
    return { step, retried, detail: job.waitingBatch ? '절약 모드 결과를 기다리고 있어요' : genDetail(job.step, track), message: undefined }
  if (job.status === 'DONE' && !gone) return { step, retried, detail: null, message: undefined }
  const msg =
    job.status === 'QUEUED' ? (
      <p className="truncate text-[14px] font-semibold text-text-muted">앞 작업이 끝나면 시작해요.</p>
    ) : job.status === 'CANCELED' ? (
      <p className="truncate text-[14px] font-semibold text-text-muted">취소한 작업이에요. 만들어진 것은 없어요.</p>
    ) : job.status === 'FAILED' ? (
      <p role="alert" title={job.error ?? undefined} className="flex min-w-0 items-center gap-2 text-[14px] font-semibold text-alert">
        <CircleAlert size={16} className="shrink-0" aria-hidden />{' '}
        <span className="truncate">{job.error ?? '과제를 만들지 못했어요. 이유를 알 수 없어요.'}</span>
      </p>
    ) : (
      <p data-testid="task-deleted" className="flex items-center gap-2 text-[14px] font-semibold text-text-muted">
        <Trash2 size={16} aria-hidden /> 삭제된 과제예요. 검수·미리보기를 할 수 없어요.
      </p>
    )
  return { step, retried, detail: null, message: msg }
}
