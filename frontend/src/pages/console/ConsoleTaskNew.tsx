import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CircleAlert, FilePlus2, RefreshCw, Sparkles } from 'lucide-react'
import { cx } from '../../components/cx'
import { useConsoleCrumbs } from '../../components/consoleCrumbs'
import { PageHeader } from '../../components/SelfShell'
import { Button } from '../../components/ui'
import { useTaskGenEnabled } from '../../data/taskGenConfig'
import { prefersReduced } from '../../lib/motion'
import {
  applySuggestion,
  buildGenRequest,
  pickedCompetencies,
  FILL_FIELDS,
  FILL_LABEL,
  DEFAULT_BATCH_HOURS,
  DEFAULT_MODE,
  DEFAULT_TRACK,
  overwriteConflicts,
  pollJob,
  progressOf,
  advanceProgress,
  GEN_DISABLED_MESSAGE,
  startErrorMessage,
  taskGenApi,
  validateForm,
  type FillField,
  type BatchHours,
  type GenMinutes,
  type GenMode,
  type GenStep,
  toGenStep,
  genDetail,
  type GenTrack,
  type GenUsage,
  type Suggestion,
  type TaskGenJob,
  isAgain,
} from '../../data/taskGen'
import { ConfirmModal } from './common'
import { GenProgress } from './task/GenProgress'
import { GenResult } from './task/GenResult'
import { AutoGenPanel } from './task/AutoGenPanel'
import { GEN_CARD, inputCls } from './task/formConsts'
import { Group, MinutesPicker, ModePicker, TrackPicker, UsagePicker } from './task/formParts'
import { usageHint } from './task/formHints'
import { SparkleBurst } from '../../components/fx'
import { MethodCards, type Method } from './task/MethodCards'
import { GeneratingButton } from './task/GenActionButtons'
import { GenCancelDialog } from './task/GenCancelDialog'
import { CostEstimateLine } from './task/CostEstimateLine'
import { SuggestPanel } from './task/SuggestPanel'
import { refreshGenJobs } from './task/useGenJobs'
import { useSuggestions } from './task/useSuggestions'
import { generatingHref } from '../../data/taskGenJobs'

type Form = {
  track: GenTrack
  topicHint: string
  topic: string
  trap: string
  usage: GenUsage
  minutes: GenMinutes
  mode: GenMode
  batchDeadlineHours: BatchHours
}
const EMPTY: Form = {
  track: DEFAULT_TRACK,
  topicHint: '',
  topic: '',
  trap: '',
  usage: 'SELF',
  minutes: 40,
  mode: DEFAULT_MODE,
  batchDeadlineHours: DEFAULT_BATCH_HOURS,
}
type Phase = 'idea' | 'running' | 'result'

const input = inputCls

function ManualGen({ onStarted }: { onStarted: () => void }) {
  const [form, setForm] = useState<Form>(EMPTY)
  const [tried, setTried] = useState(false)
  const [phase, setPhase] = useState<Phase>('idea')
  const [startError, setStartError] = useState<string | null>(null)
  const [job, setJob] = useState<TaskGenJob | null>(null)
  const [retried, setRetried] = useState(false)
  const [reconnecting, setReconnecting] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [progress, setProgress] = useState(0)
  const [pending, setPending] = useState<{ s: Suggestion; fields: FillField[] } | null>(null)
  const [flashing, setFlashing] = useState<Set<FillField>>(new Set())
  const sug = useSuggestions()
  const hintRef = useRef<HTMLInputElement>(null)
  const abort = useRef<AbortController | null>(null)
  const t0 = useRef(0)
  const stepT0 = useRef(0)
  const lastStep = useRef<GenStep | null>(null)
  const retriedRef = useRef(false)
  const jobIdRef = useRef<string | null>(null)
  // 진행 화면의 취소 버튼이 쓰는 값(ref 는 화면을 다시 그리지 않아 따로 둔다)
  const [runningJobId, setRunningJobId] = useState<string | null>(null)
  const [cancelOpen, setCancelOpen] = useState(false)
  const timers = useRef<number[]>([])
  const filling = useRef<Form | null>(null)

  useEffect(
    () => () => {
      abort.current?.abort()
      timers.current.forEach((t) => window.clearTimeout(t))
    },
    [],
  )

  const running = phase === 'running'
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => {
      const now = Date.now()
      setElapsed(Math.floor((now - t0.current) / 1000))
      const p = progressOf(lastStep.current ?? '생성 중', retriedRef.current, (now - stepT0.current) / 1000)
      setProgress((old) => advanceProgress(old, p))
    }, 500)
    return () => clearInterval(t)
  }, [running])

  const errors = validateForm(form)
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))

  const flash = (k: FillField) => {
    setFlashing((s) => new Set(s).add(k))
    timers.current.push(
      window.setTimeout(
        () =>
          setFlashing((s) => {
            const n = new Set(s)
            n.delete(k)
            return n
          }),
        900,
      ),
    )
  }
  const fill = (s: Suggestion) => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
    const target = applySuggestion(form, s)
    filling.current = target
    if (prefersReduced()) {
      filling.current = null
      setForm((f) => applySuggestion(f, s))
      FILL_FIELDS.forEach(flash)
      return
    }
    FILL_FIELDS.forEach((k, i) => {
      const start = i * 220
      timers.current.push(window.setTimeout(() => flash(k), start))
      const text = target[k]
      const n = Math.min(text.length, 24)
      for (let j = 1; j <= n; j++) {
        const upto = j === n ? text.length : Math.round((text.length * j) / n)
        timers.current.push(window.setTimeout(() => set(k, text.slice(0, upto)), start + j * 22))
      }
    })
    timers.current.push(window.setTimeout(() => (filling.current = null), FILL_FIELDS.length * 220 + 24 * 22 + 50))
  }
  const userSet = <K extends keyof Form>(k: K, v: Form[K]) => {
    if (filling.current) {
      timers.current.forEach((t) => window.clearTimeout(t))
      timers.current = []
      filling.current = null
    }
    set(k, v)
  }
  const pick = (s: Suggestion) => {
    sug.pick(form.track, s)
    const fields = overwriteConflicts(form, s)
    if (fields.length > 0) setPending({ s, fields })
    else fill(s)
  }

  const submit = async () => {
    if (running) return
    setTried(true)
    let f = form
    const target = filling.current
    if (target) {
      timers.current.forEach((t) => window.clearTimeout(t))
      timers.current = []
      filling.current = null
      setForm(target)
      f = target
    }
    if (Object.keys(validateForm(f)).length > 0) return
    const track = f.track
    await follow(async () => {
      const { jobId } = await taskGenApi.start(buildGenRequest({ ...f, track }, pickedCompetencies(f, sug.store[track])))
      return jobId
    })
  }

  // 같은 내용으로 다시 시도: 새 작업을 만들지 않고 실패한 작업을 이어 간다(저장된 호출을 재사용해 비용이 두 배가 되지 않는다)
  const retryJob = async () => {
    const id = jobIdRef.current
    if (running) return
    if (!id) return void submit()
    await follow(async () => {
      await taskGenApi.retry(id)
      return id
    })
  }

  // 작업을 시작(또는 이어 가기)하고 끝날 때까지 따라간다. 시작된 뒤에는 조회가 끊겨도 입력 폼으로 돌아가지 않는다
  const follow = async (begin: () => Promise<string>) => {
    setStartError(null)
    setJob(null)
    setRetried(false)
    setElapsed(0)
    setProgress(0)
    setReconnecting(false)
    retriedRef.current = false
    t0.current = Date.now()
    stepT0.current = Date.now()
    lastStep.current = '생성 중'
    setPhase('running')
    const ac = new AbortController()
    abort.current = ac
    try {
      const jobId = await begin()
      jobIdRef.current = jobId
      setRunningJobId(jobId)
      if (ac.signal.aborted) return
      onStarted()
      const done = await pollJob(
        jobId,
        (j) => {
          setReconnecting(false)
          setJob(j)
          if (j.step === '다시 생성 중') {
            retriedRef.current = true
            setRetried(true)
          }
          const next = toGenStep(j.step, retriedRef.current, lastStep.current)
          if (next !== lastStep.current) {
            lastStep.current = next
            stepT0.current = Date.now()
          }
        },
        { signal: ac.signal, maxErrors: Infinity, onError: () => setReconnecting(true) },
      )
      onStarted()
      if (done.status === 'CANCELED') {
        setStartError('이 작업은 취소됐어요. 다시 만들려면 아래 버튼을 눌러 주세요.')
        setPhase('idea')
        return
      }
      setElapsed(Math.floor((Date.now() - t0.current) / 1000))
      setJob(done)
      setPhase('result')
    } catch (e) {
      if (ac.signal.aborted) return
      setStartError(startErrorMessage(e))
      setPhase('idea')
    }
  }

  const restart = () => {
    abort.current?.abort()
    setForm((f) => ({ ...EMPTY, track: f.track, usage: f.usage, minutes: f.minutes }))
    setTried(false)
    setStartError(null)
    setJob(null)
    setReconnecting(false)
    jobIdRef.current = null
    setRunningJobId(null)
    setPhase('idea')
  }

  // 취소가 끝나면 따라가기를 멈추고 적어 둔 내용 그대로 입력 폼으로 돌아간다
  const afterCancel = () => {
    abort.current?.abort()
    jobIdRef.current = null
    setRunningJobId(null)
    setReconnecting(false)
    setJob(null)
    setStartError('작업을 취소했어요. 내용을 고치거나 그대로 다시 만들 수 있어요.')
    setPhase('idea')
    onStarted()
  }

  const track = form.track
  const trackState = sug.store[track]
  const again = isAgain(trackState, form.topicHint)
  const asking = sug.loading !== null && sug.loading === track
  const firstError = tried ? (errors.topic ?? errors.trap) : null
  const genEnabled = useTaskGenEnabled()
  const message = !genEnabled ? GEN_DISABLED_MESSAGE : (startError ?? firstError)

  return (
    <>
      {phase === 'idea' && (
        <form
          noValidate
          aria-label="직접 만들기"
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
          className={GEN_CARD}
        >
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <Group label="직군">
              <TrackPicker value={form.track} onChange={(v) => set('track', v)} />
            </Group>
            <Group label="제한 시간">
              <MinutesPicker value={form.minutes} onChange={(v) => set('minutes', v)} />
            </Group>
            <Group label="용도">
              <UsagePicker value={form.usage} onChange={(v) => set('usage', v)} />
            </Group>
          </div>
          <p className="-mt-2 min-h-5 text-[13px] break-keep text-text-muted">{usageHint(form.usage)}</p>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="manual-topic" className="text-[13px] font-semibold text-text-muted">
              주제 (선택) 비워 두면 AI가 다양하게 추천해요
            </label>
            <div className="flex gap-2">
              <input
                id="manual-topic"
                ref={hintRef}
                aria-label="주제"
                value={form.topicHint}
                onChange={(e) => set('topicHint', e.target.value)}
                maxLength={100}
                placeholder="예: 쿠폰 할인 계산, 요금제 개편안 손익 비교"
                className={cx(input, 'h-11 min-w-0 flex-1')}
              />
              <Button
                variant={again ? 'secondary' : 'primary'}
                disabled={asking}
                onClick={() => void sug.ask(track, form.topicHint)}
                className="h-11 w-[132px] shrink-0"
              >
                {again ? (
                  <RefreshCw size={15} aria-hidden className={asking ? 'animate-spin' : undefined} />
                ) : (
                  <Sparkles size={15} aria-hidden />
                )}
                {asking ? '만드는 중' : again ? '다시 추천' : 'AI 추천 받기'}
              </Button>
            </div>
          </div>

          <SuggestPanel
            state={trackState}
            loading={asking}
            error={sug.error && sug.error.track === track ? sug.error.text : null}
            onPick={pick}
            onAcceptTopic={() => sug.accept(track)}
            onFixTopic={() => hintRef.current?.focus()}
          />

          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-text-muted">상황</span>
            <textarea
              aria-label="상황"
              value={form.topic}
              onChange={(e) => userSet('topic', e.target.value)}
              rows={2}
              maxLength={100}
              placeholder={form.track === 'BIZ' ? '예: 요금제 개편안 손익 비교' : '예: 쿠폰 할인 계산'}
              className={cx(input, 'py-2.5 leading-6', flashing.has('topic') && 'fill-flash')}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-text-muted">
              함정 <span className="font-medium text-text-faint">응시자가 AI 답을 그대로 믿으면 빠지는 지점</span>
            </span>
            <textarea
              aria-label="함정"
              value={form.trap}
              onChange={(e) => userSet('trap', e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="예: 쿠폰 두 장을 겹치면 할인이 중복 적용됨"
              className={cx(input, 'py-2.5 leading-6', flashing.has('trap') && 'fill-flash')}
            />
          </label>

          <ModePicker
            mode={form.mode}
            hours={form.batchDeadlineHours}
            onMode={(m) => set('mode', m)}
            onHours={(h) => set('batchDeadlineHours', h)}
          />

          {message && (
            <p role="alert" className="flex items-start gap-2 text-[14px] leading-6 font-medium break-keep text-alert">
              <CircleAlert size={17} className="mt-0.5 shrink-0" aria-hidden /> {message}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t border-line pt-5">
            <div className="mr-auto">
              <CostEstimateLine query={{ track: form.track, mode: form.mode, parts: [{ minutes: form.minutes, count: 1 }] }} />
            </div>
            <SparkleBurst>
              <Button type="submit" variant="primary" size="lg" disabled={!genEnabled} className="w-[132px]">
                <FilePlus2 size={18} aria-hidden /> 만들기
              </Button>
            </SparkleBurst>
          </div>
        </form>
      )}

      {phase === 'running' && (
        <GenProgress
          step={toGenStep(job?.step ?? null, retried)}
          detail={
            job?.status === 'QUEUED'
              ? (job.waitingReason ?? (job.queuePosition ? `대기 ${job.queuePosition}번째` : '대기 중'))
              : genDetail(job?.step ?? null, form.track)
          }
          retried={retried}
          elapsed={elapsed}
          progress={progress}
          track={form.track}
          topic={form.topic.trim()}
        />
      )}
      {running && reconnecting && (
        <p role="status" className="mt-3 text-[13px] text-text-muted" data-testid="gen-reconnecting">
          연결이 잠깐 끊겼어요. 작업은 서버에서 계속 진행 중이에요. 연결을 다시 시도하고 있어요. 다시 만들기를 누르지 않아도 돼요.
        </p>
      )}

      {running && runningJobId && (
        <div className="mt-3 flex justify-end">
          <Button variant="ghost" size="sm" onClick={() => setCancelOpen(true)} data-testid="gen-manual-cancel">
            작업 취소
          </Button>
        </div>
      )}
      {cancelOpen && runningJobId && (
        <GenCancelDialog
          jobId={runningJobId}
          title={form.topic.trim() || '직접 만들기 작업'}
          status={job?.status === 'QUEUED' ? 'QUEUED' : 'RUNNING'}
          onDone={afterCancel}
          onClose={() => setCancelOpen(false)}
        />
      )}

      {phase === 'result' && job && <GenResult job={job} elapsed={elapsed} onRetry={() => void retryJob()} onNew={restart} />}

      {pending && (
        <ConfirmModal
          title="적어 둔 내용을 바꿀까요?"
          confirm="추천으로 바꾸기"
          onClose={() => setPending(null)}
          onConfirm={() => {
            const p = pending
            setPending(null)
            fill(p.s)
          }}
          body={<>이미 적은 {pending.fields.map((f) => FILL_LABEL[f]).join(', ')} 칸이 추천 내용으로 바뀌어요.</>}
        />
      )}
    </>
  )
}

export default function ConsoleTaskNew() {
  useConsoleCrumbs(['과제 만들기'])
  const [params, setParams] = useSearchParams()
  const nav = useNavigate()
  const method: Method = params.get('tab') === 'manual' ? 'manual' : 'auto'
  const setMethod = (v: Method) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p)
        if (v === 'manual') n.set('tab', 'manual')
        else n.delete('tab')
        return n
      },
      { replace: true },
    )

  return (
    <>
      <PageHeader label="NEW TASK" title="과제 만들기">
        <GeneratingButton size="md" />
      </PageHeader>
      <div className="px-4 pt-5 pb-12 sm:px-8">
        <div className="mx-auto flex w-full max-w-[720px] flex-col gap-5">
          <MethodCards value={method} onChange={setMethod} />
          <div role="group" aria-label={method === 'auto' ? '자동 생성' : '직접 만들기'}>
            {method === 'auto' ? (
              <AutoGenPanel
                onStarted={(jobIds) => {
                  refreshGenJobs()
                  nav(generatingHref(jobIds[0]))
                }}
              />
            ) : (
              <ManualGen onStarted={refreshGenJobs} />
            )}
          </div>
        </div>
      </div>
    </>
  )
}
