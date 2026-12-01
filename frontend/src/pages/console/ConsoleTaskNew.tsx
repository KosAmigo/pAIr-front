// DESIGN.md §7-9-2 과제 만들기 (ADMIN). 위에 방식 카드 둘(자동 생성 = 기본 / 직접 만들기), 아래에 고른 방식의 폼 하나. 방식은 주소(?tab=manual)에 남는다.
// 직접 만들기: 직군·제한 시간·용도 한 줄 → 주제 + AI 추천 받기 → 추천 카드 → 상황·함정 → 방식·마감(항상 펼침, 기본 절약) → 만들기(예상 비용 한 줄 옆).
// 만들기를 누르면 곧바로 생성(2초마다 상태 조회, 화면을 떠나면 조회만 멈춤)하고, 결과에서 검수로 간다. 직무·난이도 칸은 없다(난이도는 AI가 정한다).
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CircleAlert, FilePlus2, RefreshCw, Sparkles } from 'lucide-react'
import { cx } from '../../components/cx'
import { useConsoleCrumbs } from '../../components/consoleCrumbs'
import { PageHeader } from '../../components/SelfShell'
import { Button } from '../../components/ui'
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
import { Group, MinutesPicker, ModePicker, ThreeLanguagesNote, TrackPicker, UsagePicker } from './task/formParts'
import { usageHint } from './task/formHints'
import { SparkleBurst } from '../../components/fx'
import { MethodCards, type Method } from './task/MethodCards'
import { GeneratingButton } from './task/GenActionButtons'
import { CostEstimateLine } from './task/CostEstimateLine'
import { SuggestPanel } from './task/SuggestPanel'
import { refreshGenJobs } from './task/useGenJobs'
import { useSuggestions } from './task/useSuggestions'
import { generatingHref } from '../../data/taskGenJobs'

/** topicHint = ②에 적는 추천 방향(주제, 선택), topic = ④의 상황(생성 요청의 topic) */
type Form = { track: GenTrack; topicHint: string; topic: string; trap: string; usage: GenUsage; minutes: GenMinutes; mode: GenMode; batchDeadlineHours: BatchHours }
const EMPTY: Form = { track: DEFAULT_TRACK, topicHint: '', topic: '', trap: '', usage: 'SELF', minutes: 40, mode: DEFAULT_MODE, batchDeadlineHours: DEFAULT_BATCH_HOURS }
type Phase = 'idea' | 'running' | 'result'

const input = inputCls

/** 직접 만들기 */
function ManualGen({ onStarted }: { onStarted: () => void }) {
  const [form, setForm] = useState<Form>(EMPTY)
  const [tried, setTried] = useState(false)
  const [phase, setPhase] = useState<Phase>('idea')
  const [startError, setStartError] = useState<string | null>(null)
  const [job, setJob] = useState<TaskGenJob | null>(null)
  const [retried, setRetried] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  // 진행 막대. 다시 생성 단계가 끼어들면 전체 길이가 늘어 비율이 줄 수 있어, 뒤로 가지 않게 큰 값만 남긴다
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
  const timers = useRef<number[]>([])
  const filling = useRef<Form | null>(null) // 채우는 중이면 다 채워졌을 때의 값

  // 화면을 떠나면 조회와 채우기 연출을 멈춘다
  useEffect(
    () => () => {
      abort.current?.abort()
      timers.current.forEach((t) => window.clearTimeout(t))
    },
    [],
  )

  // 경과 시간 (만드는 중일 때만)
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

  // ── AI 추천 채우기: 칸마다 차례로 글자가 써지고 반짝인다 ──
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
      const n = Math.min(text.length, 24) // 아무리 길어도 24번에 나눠 쓴다
      for (let j = 1; j <= n; j++) {
        const upto = j === n ? text.length : Math.round((text.length * j) / n)
        timers.current.push(window.setTimeout(() => set(k, text.slice(0, upto)), start + j * 22))
      }
    })
    timers.current.push(window.setTimeout(() => (filling.current = null), FILL_FIELDS.length * 220 + 24 * 22 + 50))
  }
  // 채우는 도중에 사용자가 직접 고치면 그 글을 존중해 연출을 접는다(역량도 기존대로 지워진다)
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

  /** 만들기: 채우는 도중이면 남은 글자를 한 번에 채워 카드와 같은 값으로 만든 뒤 검증하고 시작한다 */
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
    setStartError(null)
    setJob(null)
    setRetried(false)
    setElapsed(0)
    setProgress(0)
    retriedRef.current = false
    t0.current = Date.now()
    stepT0.current = Date.now()
    lastStep.current = '생성 중'
    setPhase('running')
    const ac = new AbortController()
    abort.current = ac
    try {
      const { jobId } = await taskGenApi.start(buildGenRequest({ ...f, track }, pickedCompetencies(f, sug.store[track])))
      if (ac.signal.aborted) return
      onStarted()
      const done = await pollJob(
        jobId,
        (j) => {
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
        { signal: ac.signal },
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
    setPhase('idea')
  }

  const track = form.track
  const trackState = sug.store[track]
  const again = isAgain(trackState, form.topicHint)
  const asking = sug.loading !== null && sug.loading === track
  const firstError = tried ? (errors.topic ?? errors.trap) : null
  const message = startError ?? firstError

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
                {again ? <RefreshCw size={15} aria-hidden className={asking ? 'animate-spin' : undefined} /> : <Sparkles size={15} aria-hidden />}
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
            <span className="text-[13px] font-semibold text-text-muted">함정 <span className="font-medium text-text-faint">응시자가 AI 답을 그대로 믿으면 빠지는 지점</span></span>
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

          <ModePicker mode={form.mode} hours={form.batchDeadlineHours} onMode={(m) => set('mode', m)} onHours={(h) => set('batchDeadlineHours', h)} />
          {form.track === 'DEV' && <ThreeLanguagesNote />}

          {message && (
            <p role="alert" className="flex items-start gap-2 text-[14px] leading-6 font-medium break-keep text-alert">
              <CircleAlert size={17} className="mt-0.5 shrink-0" aria-hidden /> {message}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t border-line pt-5">
            <div className="mr-auto"><CostEstimateLine query={{ track: form.track, minutes: form.minutes, mode: form.mode, count: 1 }} /></div>
            <SparkleBurst>
              <Button type="submit" variant="primary" size="lg" className="w-[132px]">
                <FilePlus2 size={18} aria-hidden /> 만들기
              </Button>
            </SparkleBurst>
          </div>
        </form>
      )}

      {phase === 'running' && (
        <GenProgress step={toGenStep(job?.step ?? null, retried)} detail={job?.status === 'QUEUED' ? (job.queuePosition ? `대기 ${job.queuePosition}번째` : '대기 중') : genDetail(job?.step ?? null, form.track)} retried={retried} elapsed={elapsed} progress={progress} track={form.track} topic={form.topic.trim()} />
      )}

      {phase === 'result' && job && <GenResult job={job} elapsed={elapsed} onRetry={() => void submit()} onNew={restart} />}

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

/** 과제 만들기: 위에 방식 카드 둘, 아래에 고른 방식의 폼. 방식은 ?tab=manual 로 주소에 남는다(자동 생성은 주소에 안 적는다).
 *  만드는 중인 작업의 진행 목록은 '만드는 중인 과제' 페이지에 있다(제목 오른쪽 버튼). */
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
              <AutoGenPanel onStarted={(jobIds) => { refreshGenJobs(); nav(generatingHref(jobIds[0])) }} />
            ) : (
              <ManualGen onStarted={refreshGenJobs} />
            )}
          </div>
        </div>
      </div>
    </>
  )
}
