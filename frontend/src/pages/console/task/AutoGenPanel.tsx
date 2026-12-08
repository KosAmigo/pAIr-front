import { useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CircleAlert, FilePlus2, RefreshCw, Sparkles, X, Zap } from 'lucide-react'
import { Button } from '../../../components/ui'
import { useTaskGenEnabled } from '../../../data/taskGenConfig'
import { parseGenPrefill } from '../../../data/taskExposure'
import { cx } from '../../../components/cx'
import {
  AUTO_COUNT_MAX,
  AUTO_COUNT_MIN,
  DEFAULT_AUTO,
  DEFAULT_TRACK,
  autoRequest,
  costParts,
  previewRequest,
  removeTopic,
  rerollExclude,
  GEN_DISABLED_MESSAGE,
  startErrorMessage,
  suggestErrorMessage,
  taskGenApi,
  type AutoForm,
  type AutoTopic,
  type GenTrack,
} from '../../../data/taskGen'
import { RollingNumber, SparkleBurst } from '../../../components/fx'
import { distance, prefersReduced, springs, stagger, useShouldAnimate } from '../../../lib/motion'
import { GEN_CARD } from './formConsts'
import { CountStepper } from './CountStepper'
import { CostEstimateLine } from './CostEstimateLine'
import { Group, MinutesPicker, MixSplitChips, ModePicker, TrackPicker, UsagePicker } from './formParts'

const COL1 = 'w-[60px] @min-[664px]:w-[30px]'
const COL2 = 'w-[60px]'
import { CompetencyChips } from './SuggestPanel'

export function AutoGenPanel({ onStarted }: { onStarted: (jobIds: string[]) => void }) {
  // 노출 관리의 '같은 칸 생성'이 주소 쿼리(track, minutes, usage)로 값을 채워 보낸다. 시간을 정했으면 섞기는 끈다
  const [prefill] = useState(() => parseGenPrefill(window.location.search))
  const [track, setTrack] = useState<GenTrack>(prefill.track ?? DEFAULT_TRACK)
  const [rest, setRest] = useState({
    ...DEFAULT_AUTO,
    ...(prefill.minutes ? { minutes: prefill.minutes, minutesMix: false } : null),
    ...(prefill.usage ? { usage: prefill.usage } : null),
  })
  const [topics, setTopics] = useState<AutoTopic[] | null>(null)
  const [fetchedKey, setFetchedKey] = useState('')
  const [seen, setSeen] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [batch, setBatch] = useState(0)
  const [sending, setSending] = useState(false)
  const [skipping, setSkipping] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const animate = useShouldAnimate({ essential: true })
  const seq = useRef(0)
  const topicsRef = useRef<HTMLElement>(null)

  const count = rest.count
  const form: AutoForm = { ...rest, track, count }
  const set = <K extends keyof typeof rest>(k: K, v: (typeof rest)[K]) => setRest((r) => ({ ...r, [k]: v }))
  const key = `${track}|${rest.minutesMix ? 'MIX' : rest.minutes}|${count}`
  const stale = topics !== null && key !== fetchedKey

  const fetchTopics = async (exclude: string[]) => {
    if (loading) return
    const my = ++seq.current
    setLoading(true)
    setError(null)
    try {
      const got = await taskGenApi.preview(previewRequest(form, exclude))
      if (my !== seq.current) return
      const first = topics === null
      setTopics(got)
      setBatch((b) => b + 1)
      setFetchedKey(key)
      setSeen(rerollExclude(exclude, got))
      if (first)
        requestAnimationFrame(() => topicsRef.current?.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'nearest' }))
    } catch (e) {
      if (my === seq.current) setError(suggestErrorMessage(e))
    } finally {
      if (my === seq.current) setLoading(false)
    }
  }

  const preview = () => {
    void fetchTopics([])
  }

  const start = async (withTopics: boolean) => {
    if (sending) return
    setSending(true)
    setSkipping(!withTopics)
    setError(null)
    try {
      const res = await taskGenApi.startAuto(autoRequest(form, withTopics ? topics : null))
      setTopics(null)
      setSeen([])
      onStarted(res.jobIds)
    } catch (e) {
      setError(startErrorMessage(e))
    } finally {
      setSending(false)
      setSkipping(false)
    }
  }

  const genEnabled = useTaskGenEnabled()
  const errText = genEnabled ? error : GEN_DISABLED_MESSAGE
  const errBox = errText && (
    <p role="alert" className="flex items-start gap-2 text-[14px] leading-6 font-medium break-keep text-alert">
      <CircleAlert size={17} className="mt-0.5 shrink-0" aria-hidden /> {errText}
    </p>
  )
  const hasTopics = topics !== null
  const firstLoad = loading && topics === null
  const skipPicking = sending && skipping
  const showSkeleton = firstLoad || skipPicking

  return (
    <div className="flex flex-col gap-5">
      <form
        noValidate
        aria-label="자동 생성"
        onSubmit={(e) => {
          e.preventDefault()
          preview()
        }}
        className={GEN_CARD}
      >
        <div className="@container">
          <div className="grid grid-cols-1 items-start gap-x-8 gap-y-4 @min-[664px]:grid-cols-[auto_auto] @min-[664px]:justify-start">
            <Group label="직군" labelWidth={COL1}>
              <TrackPicker value={track} onChange={setTrack} />
            </Group>
            <Group label="제한 시간" labelWidth={COL2}>
              <MinutesPicker
                value={rest.minutes}
                onChange={(m) => set('minutes', m)}
                mix={{ on: rest.minutesMix, count, onChange: (on) => set('minutesMix', on) }}
              />
            </Group>
            <Group label="용도" labelWidth={COL1}>
              <UsagePicker value={rest.usage} onChange={(u) => set('usage', u)} />
            </Group>
            <Group label="개수" labelWidth={COL2}>
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
                <CountStepper label="개수" value={rest.count} min={AUTO_COUNT_MIN} max={AUTO_COUNT_MAX} onChange={(n) => set('count', n)} />
                <MixSplitChips on={rest.minutesMix} count={count} />
              </div>
            </Group>
            <ModePicker
              mode={rest.mode}
              hours={rest.batchDeadlineHours}
              onMode={(m) => set('mode', m)}
              onHours={(h) => set('batchDeadlineHours', h)}
              grid={[COL1, COL2]}
            />
          </div>
        </div>

        {!hasTopics && errBox}
        <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t border-line pt-5">
          {!hasTopics && (
            <div className="mr-auto">
              <CostEstimateLine query={{ track: form.track, mode: form.mode, parts: costParts(form, form.count) }} />
            </div>
          )}
          {hasTopics && <span className="mr-auto" />}
          <Button variant="ghost" onClick={() => void start(false)} disabled={sending || loading || !genEnabled} className="w-[148px]">
            {skipPicking ? (
              <>
                <RefreshCw size={16} aria-hidden className="animate-spin" /> 주제 정하는 중
              </>
            ) : (
              '주제 미리보기 생략'
            )}
          </Button>
          <SparkleBurst disabled={loading || sending || !genEnabled}>
            <Button type="submit" variant="primary" size="lg" disabled={loading || sending || !genEnabled} className="group/btn w-[150px]">
              {loading ? (
                <>
                  <RefreshCw size={16} aria-hidden className="animate-spin" /> 받는 중
                </>
              ) : (
                <>주제 추천받기</>
              )}
            </Button>
          </SparkleBurst>
        </div>
      </form>

      <AnimatePresence mode="popLayout">
        {showSkeleton && (
          <motion.section
            key="skeleton"
            aria-label={skipPicking ? '주제를 정하는 중' : '주제를 받는 중'}
            aria-busy
            initial={animate ? { opacity: 0, y: distance.app / 2 } : false}
            animate={{ opacity: 1, y: 0 }}
            exit={animate ? { opacity: 0, transition: { duration: 0.15 } } : undefined}
            transition={springs.gentle}
            className={GEN_CARD}
          >
            <div className="flex items-center gap-2 text-[18px] font-extrabold tracking-[-0.01em] text-text">
              <Sparkles size={18} className="animate-pulse text-brand motion-reduce:animate-none" aria-hidden /> 주제를 고르는 중
              {skipPicking && <span className="text-[14px] font-semibold text-text-muted">주제를 고르고 바로 생성을 시작해요</span>}
              <span className="ml-1 text-[14px] font-semibold text-text-muted">
                <span className="tnum font-mono">{count}</span>개
              </span>
            </div>
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {Array.from({ length: Math.min(count, 4) }, (_, i) => (
                <li key={i} className="shimmer flex h-[196px] flex-col gap-3 rounded-2xl border border-brand/20 bg-panel p-5">
                  <span className="h-7 w-28 rounded-full bg-panel-raised" />
                  <span className="h-5 w-4/5 rounded bg-panel-raised" />
                  <span className="mt-auto h-[68px] w-full rounded-xl bg-panel-raised" />
                </li>
              ))}
            </ul>
          </motion.section>
        )}
      </AnimatePresence>

      {hasTopics && (
        <section ref={topicsRef} aria-labelledby="auto-preview-title" className={cx(GEN_CARD, 'scroll-mt-4')}>
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <h2 id="auto-preview-title" className="flex items-center gap-2 text-[18px] font-extrabold tracking-[-0.01em] text-text">
                <Sparkles size={18} className="text-brand" aria-hidden /> 주제 미리보기
              </h2>
              <p
                role={stale ? 'status' : undefined}
                className={cx('mt-0.5 text-[14px] break-keep', stale ? 'font-semibold text-caution' : 'text-text-muted')}
              >
                {stale ? (
                  '설정이 바뀌어 받은 주제가 낡았어요. 다시 받아 주세요.'
                ) : (
                  <>
                    마음에 안 드는 주제는 빼세요. 남은{' '}
                    <RollingNumber value={topics.length} className="align-bottom font-mono font-bold text-text" />
                    개로 만들어요.
                  </>
                )}
              </p>
            </div>
            <Button
              variant={stale ? 'primary' : 'ghost'}
              onClick={() => void fetchTopics(stale ? [] : seen)}
              disabled={loading}
              className="w-[112px]"
            >
              <RefreshCw size={16} aria-hidden className={loading ? 'animate-spin' : undefined} /> 다시 받기
            </Button>
          </div>

          <div
            aria-busy={loading}
            className={cx('transition-opacity duration-150 motion-reduce:transition-none', (loading || stale) && 'opacity-60')}
          >
            {topics.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line-strong px-5 py-8 text-center text-[14px] text-text-muted">
                주제를 모두 뺐어요. 다시 받거나, 미리보기 없이 서버가 고르게 하세요.
              </p>
            ) : (
              <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <AnimatePresence mode="popLayout">
                  {topics.map((t, i) => (
                    <motion.li
                      key={batch + '|' + t.situation}
                      layout={animate ? 'position' : false}
                      initial={animate ? { opacity: 0, y: distance.app, scale: 0.96 } : false}
                      animate={{ opacity: 1, y: 0, scale: 1, transition: { ...springs.gentle, delay: Math.min(i, 9) * stagger.normal } }}
                      exit={animate ? { opacity: 0, scale: 0.9, transition: { duration: 0.18 } } : undefined}
                      transition={{ layout: springs.snappy }}
                      className={cx('rounded-2xl', loading && 'shimmer')}
                    >
                      <TopicCard
                        t={t}
                        showMinutes={rest.minutesMix}
                        onRemove={() => setTopics((cur) => removeTopic(cur ?? [], t.situation))}
                      />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </div>

          {errBox}
          <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t border-line pt-5">
            <div className="mr-auto">
              <CostEstimateLine
                query={{ track: form.track, mode: form.mode, parts: costParts(form, Math.max(1, topics.length), topics) }}
              />
            </div>
            <SparkleBurst disabled={sending || loading || stale || topics.length === 0 || !genEnabled}>
              <Button
                variant="primary"
                size="lg"
                onClick={() => void start(true)}
                disabled={sending || loading || stale || topics.length === 0 || !genEnabled}
                className="w-[150px]"
              >
                {sending ? <RefreshCw size={18} aria-hidden className="animate-spin" /> : <FilePlus2 size={18} aria-hidden />}{' '}
                {sending ? '만드는 중' : '이대로 만들기'}
              </Button>
            </SparkleBurst>
          </div>
        </section>
      )}
    </div>
  )
}

function TopicCard({ t, showMinutes, onRemove }: { t: AutoTopic; showMinutes: boolean; onRemove: () => void }) {
  return (
    <article className="flex h-full flex-col gap-3 rounded-2xl border border-line bg-panel p-5 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-[0_10px_28px_-14px_rgb(108_71_255/0.45)] motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex h-7 max-w-full items-center gap-1.5 rounded-full border border-brand/30 bg-brand-dim px-2.5 text-[13px] font-bold">
          <Zap size={13} aria-hidden className="shrink-0 text-brand" fill="currentColor" />
          <span className="text-brand-gradient truncate">{t.trapType || '함정'}</span>
        </span>
        {showMinutes && t.minutes && (
          <span
            data-testid="topic-minutes"
            className="tnum ml-auto inline-flex h-7 w-[52px] shrink-0 items-center justify-center rounded-full bg-panel-raised text-[13px] font-bold text-text-muted"
          >
            <span className="font-mono">{t.minutes}</span>분
          </span>
        )}
        <button
          type="button"
          onClick={onRemove}
          aria-label={`${t.situation} 빼기`}
          className="group/rm inline-flex h-10 items-center gap-1 rounded-lg px-2.5 text-[13px] font-semibold text-text-muted transition-colors duration-150 outline-none hover:bg-alert/10 hover:text-alert focus-visible:ring-4 focus-visible:ring-brand/30"
        >
          <X size={14} aria-hidden className="transition-transform duration-200 group-hover/rm:rotate-90" /> 빼기
        </button>
      </div>
      <p className="text-[16px] leading-6 font-bold break-keep text-balance text-text">{t.situation}</p>
      <div className="mt-auto flex flex-col gap-1 rounded-xl bg-panel-raised p-3">
        <span className="text-[12px] font-bold text-text-muted">함정</span>
        <span className="text-[14px] leading-6 font-medium break-keep text-pretty text-text">{t.trap}</span>
      </div>
      <CompetencyChips keys={t.competencies} />
    </article>
  )
}
