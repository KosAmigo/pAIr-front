// 만드는 중인 과제 상세 (오른쪽). 위 고정 머리(주제·칩·진행·버튼) + 아래 탭(만들어진 내용 / 자동 확인).
// 머리: 직군 타일 + 주제 + 오른쪽 위 버튼 한 자리(대기 = 취소, 완료 = 미리보기·검수하기) / 상태·분·방식·마감·비용 칩 / 진행 막대·단계 점·지금 하는 일.
// 탭은 기본이 '만들어진 내용'이고, 자동 확인에 실패가 있으면 '자동 확인'이 먼저 열린다. 함정은 내용 탭 맨 위에 둔다.
// 만들어진 내용은 content API(GET /task-gen/{id}/content)에서 오고, 아직 안 나온 단계는 '아직 만들지 않았어요'로 둔다.
// 결함·숨은 테스트는 관리자만 보는 정보라 '검수용' 배지를 붙인다.
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, CircleAlert, Clock, Coins, Eye, Lock, Trash2, X, Zap } from 'lucide-react'
import { cx } from '../../../components/cx'
import { TRACK_ICON, USAGE_ICON } from '../../../components/domainIcons'
import { ButtonLink } from '../../../components/ui'
import { RequirementsView } from '../../../components/RequirementsView'
import { queryKeys } from '../../../data/queryKeys'
import {
  canCancel,
  cancelErrorMessage,
  costLabel,
  countChecks,
  fmtClock,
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
import { contentSections, type ContentSection } from '../../../data/taskGenJobs'
import { queryClient } from '../../../queryClient'
import { CheckTable } from './CheckTable'
import { CHIP, CHIP_NEUTRAL, MIN_CHIP, MODE_CHIP } from './genChips'
import { TONE } from './formConsts'
import { GenStepper } from './GenStepper'
import { TRACK_TONE } from './trackTone'
import { useGenJobDetail } from './useGenJobDetail'
import { refreshGenJobs } from './useGenJobs'

type TabKey = 'content' | 'checks'

export function GenJobDetail({ jobId, row, onBack }: { jobId: string; row: JobRow | null; onBack: () => void }) {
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
  const [picked, setPicked] = useState<TabKey | null>(null)
  const tab: TabKey = picked ?? (n.fail > 0 ? 'checks' : 'content')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const gone = !!job && taskGone(job)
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
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-alert/30 bg-alert/8 px-4 py-3 text-[14px] leading-6 break-keep text-text">
          <CircleAlert size={18} className="mt-0.5 shrink-0 text-alert" aria-hidden /> 작업을 불러오지 못했어요. {detail.error}
        </p>
      )}

      {/* 머리: 목록 카드와 같은 흰 카드 */}
      <header className="z-10 flex flex-col gap-3 rounded-xl border border-line bg-white p-4 lg:sticky lg:top-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {TrackIcon && (
            <span
              title={track === 'DEV' ? '개발' : '비개발'}
              className={cx('inline-flex size-10 shrink-0 items-center justify-center rounded-xl ring-1', tone ? cx(tone.tile, tone.ring) : 'bg-brand-dim text-brand ring-brand/30')}
            >
              <TrackIcon size={20} aria-hidden />
            </span>
          )}
          <h2 className="min-w-0 flex-1 basis-48 text-[20px] leading-7 font-extrabold tracking-[-0.02em] break-keep text-text">{topic}</h2>
          {/* 버튼 한 자리: 상태가 바뀌어도 자리와 높이는 그대로 */}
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
                  검수하기 <ArrowRight size={16} aria-hidden />
                </ButtonLink>
              </>
            )}
          </div>
        </div>

        {notice && (
          <p role="alert" className="flex items-start gap-2 rounded-lg border border-alert/30 bg-alert/8 px-3 py-2 text-[13px] leading-5 break-keep text-text">
            <CircleAlert size={16} className="mt-0.5 shrink-0 text-alert" aria-hidden /> {notice}
          </p>
        )}

        <ul aria-label="만들 때 정한 내용" className="flex min-h-7 flex-wrap items-center gap-1.5">
          {v && (
            <li key={v.label} className={cx('fade-in inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[13px] font-bold', TONE[v.tone])}>
              {v.tone === 'run' && <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none" />}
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

        {job && <Progress job={job} track={track ?? 'DEV'} gone={gone} />}
      </header>

      {/* 탭 */}
      <div role="tablist" aria-label="상세 보기" className="flex gap-1 border-b border-line">
        <TabButton id="content" on={tab === 'content'} onPick={setPicked}>
          만들어진 내용
        </TabButton>
        <TabButton id="checks" on={tab === 'checks'} onPick={setPicked}>
          자동 확인
          {checks.length > 0 && (
            <span className={cx('tnum font-mono text-[12px]', n.fail > 0 ? 'text-alert' : n.warn > 0 ? 'text-caution' : 'text-signal')}>
              {n.pass}/{checks.length}
            </span>
          )}
          {n.fail > 0 && <span aria-hidden className="size-1.5 rounded-full bg-alert" />}
        </TabButton>
      </div>

      <div role="tabpanel" id={`gen-panel-${tab}`} aria-labelledby={`gen-tab-${tab}`} className="flex flex-col gap-3">
        {tab === 'content' ? (
          <>
            {trap && (
              <p className="rounded-xl border border-caution/25 bg-caution/5 px-4 py-3 text-[14px] leading-6 break-keep text-text">
                <span className="mr-2 inline-flex h-5 items-center rounded-full bg-caution/15 px-2 align-middle text-[12px] font-bold text-caution">함정</span>
                {trap}
              </p>
            )}
            {detail?.contentError && !content && <p className="text-[13px] break-keep text-text-muted">만들어진 내용을 아직 불러오지 못했어요.</p>}
            <ul className="flex flex-col gap-2">
              {sections.map((s) => (
                <li key={s.key}>
                  <Section s={s} />
                </li>
              ))}
            </ul>
          </>
        ) : checks.length > 0 ? (
          <CheckTable checks={checks} />
        ) : (
          <p className="rounded-xl border border-dashed border-line-strong px-4 py-6 text-center text-[14px] font-semibold break-keep text-text-muted">아직 자동 확인을 하지 않았어요.</p>
        )}
      </div>
    </section>
  )
}

function TabButton({ id, on, onPick, children }: { id: TabKey; on: boolean; onPick: (t: TabKey) => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      id={`gen-tab-${id}`}
      aria-selected={on}
      aria-controls={`gen-panel-${id}`}
      onClick={() => onPick(id)}
      className={cx(
        '-mb-px inline-flex h-11 items-center gap-1.5 border-b-2 px-3 text-[14px] font-extrabold outline-none transition-colors duration-150 focus-visible:ring-4 focus-visible:ring-brand/30 motion-reduce:transition-none',
        on ? 'border-brand text-text' : 'border-transparent text-text-muted hover:text-text',
      )}
    >
      {children}
    </button>
  )
}

/** 머리의 진행 칸. 상태가 바뀌어도 높이가 같게(막대 + 같은 높이의 자리), 글만 바뀐다 */
function Progress({ job, track, gone }: { job: TaskGenJob & Partial<JobRow>; track: GenTrack; gone: boolean }) {
  const retried = job.step === '다시 생성 중'
  const base = { job, step: toGenStep(job.step, retried), retried, track, detail: null as string | null, gone }
  if (job.status === 'RUNNING') return <GenStepper {...base} detail={job.waitingBatch ? '절약 모드 결과를 기다리고 있어요' : genDetail(job.step, track)} />
  if (job.status === 'DONE' && !gone) return <GenStepper {...base} />
  const msg =
    job.status === 'QUEUED' ? (
      <p className="text-[14px] font-semibold break-keep text-text-muted">앞 작업이 끝나면 시작해요.</p>
    ) : job.status === 'CANCELED' ? (
      <p className="text-[14px] font-semibold break-keep text-text-muted">취소한 작업이에요. 만들어진 것은 없어요.</p>
    ) : job.status === 'FAILED' ? (
      <p role="alert" className="flex items-start gap-2 text-[14px] leading-6 font-semibold break-words text-alert">
        <CircleAlert size={18} className="mt-0.5 shrink-0" aria-hidden /> {job.error ?? '과제를 만들지 못했어요. 이유를 알 수 없어요.'}
      </p>
    ) : (
      <p data-testid="task-deleted" className="flex items-center gap-2 text-[14px] font-semibold break-keep text-text-muted">
        <Trash2 size={16} aria-hidden /> 삭제된 과제예요. 검수·미리보기를 할 수 없어요.
      </p>
    )
  return <GenStepper {...base} message={msg} />
}

const ReviewBadge = () => (
  <span className="inline-flex h-5 items-center gap-1 rounded-full bg-caution/15 px-2 text-[12px] font-bold text-caution">
    <Lock size={11} aria-hidden /> 검수용
  </span>
)

/** 단계 하나: 나왔으면 접었다 펼치는 목록, 아직이면 자리 표시 */
function Section({ s }: { s: ContentSection }) {
  if (!s.ready) {
    return (
      <div className="flex min-h-12 items-center gap-2 rounded-xl border border-dashed border-line-strong px-4 py-3 text-[14px] text-text-muted">
        <span className="font-bold">{s.title}</span>
        {s.adminOnly && <ReviewBadge />}
        <span className="ml-auto">아직 만들지 않았어요</span>
      </div>
    )
  }
  return (
    <details open={s.key === 'blueprint'} className="group rounded-xl border border-line bg-white">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-xl px-4 py-3 text-[15px] outline-none focus-visible:ring-4 focus-visible:ring-brand/30 [&::-webkit-details-marker]:hidden">
        <Check size={16} strokeWidth={3} className="text-signal" aria-hidden />
        <span className="font-bold text-text">{s.title}</span>
        {s.adminOnly && <ReviewBadge />}
        <span className="ml-auto text-[13px] text-text-muted group-open:hidden">펼치기</span>
        <span className="ml-auto hidden text-[13px] text-text-muted group-open:inline">접기</span>
      </summary>
      <div className="flex flex-col gap-4 border-t border-line px-4 py-4">
        {s.blocks.length === 0 && <p className="text-[14px] text-text-muted">나온 내용이 아직 없어요.</p>}
        {s.blocks.map((b) => (
          <div key={b.label}>
            <p className="flex items-center gap-2 text-[13px] font-bold text-text-muted">
              {b.label}
              {b.adminOnly && <ReviewBadge />}
            </p>
            {b.label === '요구사항' ? (
              <RequirementsView lines={b.lines} className="mt-1.5" />
            ) : b.lines.length === 1 ? (
              <p className="mt-1 text-[14px] leading-6 break-keep text-text">{b.lines[0]}</p>
            ) : (
              <ul className="mt-1 flex list-disc flex-col gap-1 pl-5 text-[14px] leading-6 break-keep text-text">
                {b.lines.map((l, i) => (
                  <li key={`${i}-${l}`}>{l}</li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </details>
  )
}
