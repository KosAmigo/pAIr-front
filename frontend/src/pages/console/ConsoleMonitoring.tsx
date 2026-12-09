// 서버 현황 (ADMIN): 서버가 자기 지표를 10초마다 읽어 둔 값을 10분·30분·1시간·24시간 구간의 카드와 꺾은선으로 보여 준다 (GET /api/admin/monitoring).
// 운영의 Prometheus·Grafana 와 같은 지표(Micrometer)를 읽지만 콘솔 안에서 바로 보이게 한 요약 화면이다.
import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Activity, Camera, Gauge, Loader2, Radio } from 'lucide-react'
import { cx } from '../../components/cx'
import { ErrorState } from '../../components/ErrorState'
import { Panel } from '../../components/ui'
import { MONITORING_REFRESH_MS, monitoringQuery } from '../../data/monitoring'
import { errorMessage } from '../../data/queryKeys'
import { GradientText } from '../../components/fx'
import { PillTabs } from './ConsoleHero'
import { ConsoleSummary, SUMMARY_TONE } from './ConsoleSummary'
import {
  OVERALL_LABEL,
  RANGES,
  bucketSeconds,
  countIn,
  pointIndexAt,
  VISION_LABEL,
  formatMs,
  formatUptime,
  lastOf,
  linePath,
  rangeLabel,
  overallLevel,
  percentOf,
  type HealthLevel,
  type AiMetrics,
  type Monitoring,
  type MonitoringRange,
} from './monitoringView'

const LEVEL_BADGE: Record<HealthLevel, string> = {
  OK: 'bg-signal-dim text-signal',
  WARN: 'bg-caution/10 text-caution',
  ALERT: 'bg-alert/10 text-alert',
}
const LEVEL_DOT: Record<HealthLevel, string> = { OK: 'bg-signal', WARN: 'bg-caution', ALERT: 'bg-alert' }

export default function ConsoleMonitoring() {
  const [range, setRange] = useState<MonitoringRange>('10m')
  const q = useQuery(monitoringQuery(range))
  return (
    <div className="flex flex-col gap-6 px-8 pt-6 pb-12">
      {q.error && !q.data ? (
        <ErrorState message={errorMessage(q.error) ?? '서버 현황을 불러오지 못했습니다.'} onRetry={() => void q.refetch()} />
      ) : !q.data ? (
        <p className="flex items-center gap-2 py-10 text-text-muted">
          <Loader2 size={18} className="animate-spin" aria-hidden /> 불러오는 중
        </p>
      ) : (
        <Body m={q.data} stale={q.isError} range={range} onRange={setRange} updatedAt={q.dataUpdatedAt} fetching={q.isFetching} />
      )}
    </div>
  )
}

function Body({
  m,
  stale,
  range,
  onRange,
  updatedAt,
  fetching,
}: {
  m: Monitoring
  stale: boolean
  range: MonitoringRange
  onRange: (r: MonitoringRange) => void
  updatedAt: number
  fetching: boolean
}) {
  const items = m.health
  const level = overallLevel(items)
  const h = m.history
  const times = h.map((p) => p.at)
  const heapPct = percentOf(m.current.heapUsedMb, m.current.heapMaxMb)
  return (
    <>
      <ConsoleSummary
        label="서버 현황 요약"
        eyebrow="MONITORING"
        title={
          <>
            <GradientText>서버 현황</GradientText>을 지켜봐요
          </>
        }
        description={
          <span className="flex flex-col items-start gap-2">
            <span
              role="status"
              aria-label="서버 상태"
              className={cx('inline-flex h-8 items-center gap-2 rounded-full px-3.5 text-[15px] font-semibold', LEVEL_BADGE[level])}
            >
              <Activity size={14} aria-hidden /> {OVERALL_LABEL[level]}
            </span>
            <span className="tnum font-mono text-[13px] text-stage-muted">
              켜진 지 {formatUptime(m.uptimeSeconds)} · {MONITORING_REFRESH_MS / 1000}초마다 갱신 · 마지막 갱신 {formatClock(updatedAt)}
              {fetching && ' (불러오는 중)'}
              {stale && ' · 갱신 실패, 이전 값'}
            </span>
          </span>
        }
        tilesLabel="서버 수치"
        tiles={[
          { key: 'live', label: '진행 중 회차', icon: Radio, tone: SUMMARY_TONE.alert, value: m.live.sessions, unit: '개' },
          {
            key: 'vision',
            label: '서버 추론 회차',
            icon: Camera,
            tone: SUMMARY_TONE.brand,
            value: m.live.serverVisionSessions,
            unit: '개',
          },
          {
            key: 'rps',
            label: '지금 요청',
            icon: Gauge,
            tone: SUMMARY_TONE.plain,
            value: Math.round(lastOf(h.map((p) => p.requestsPerSec))),
            unit: '/초',
          },
        ]}
      />

      <Panel label="HEALTH" title="상태 요약" reveal bodyClassName="p-5">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
          {items.map((i) => (
            <li key={i.label} className="flex items-center gap-3 rounded-lg border border-line bg-panel-raised px-3 py-2">
              <span className={cx('size-2.5 shrink-0 rounded-full', LEVEL_DOT[i.level])} aria-hidden />
              <div className="min-w-0">
                <p className="text-[13px] text-text-muted">{i.label}</p>
                <p className="tnum truncate text-[15px] font-semibold text-text">{i.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </Panel>

      <ExamPanel m={m} />

      <AiPanel ai={m.ai} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[14px] text-text-muted">그래프 구간{range === '24h' && ' · 5분 평균으로 묶어 보여 줍니다'}</p>
        <PillTabs
          id="monitoring-range"
          label="그래프 구간"
          tabs={RANGES.map((r) => ({ value: r.code, label: r.label }))}
          value={range}
          onChange={onRange}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Chart
          range={range}
          title="요청 수"
          unit="/초"
          times={times}
          count={{ label: '요청', unit: '건', perSeconds: 1 }}
          values={h.map((p) => p.requestsPerSec)}
          className="text-brand"
        />
        <Chart
          range={range}
          title="오류 응답(5xx)"
          unit="/초"
          times={times}
          count={{ label: '오류', unit: '건', perSeconds: 1 }}
          values={h.map((p) => p.errorsPerSec)}
          className="text-alert"
        />
        <Chart
          range={range}
          title="평균 응답 시간"
          unit="ms"
          times={times}
          values={h.map((p) => p.avgResponseMs)}
          className="text-brand-blue"
        />
        <Chart
          range={range}
          title="AI 토큰 사용"
          unit="토큰/분"
          times={times}
          count={{ label: '토큰', unit: '개', perSeconds: 60 }}
          values={h.map((p) => p.aiTokensPerMin)}
          className="text-brand"
        />
        <Chart
          range={range}
          title="감독 사진 전달"
          unit="장/초"
          times={times}
          count={{ label: '사진', unit: '장', perSeconds: 1 }}
          values={h.map((p) => p.framesPerSec)}
          className="text-signal"
        />
        <Chart range={range} title="CPU" unit="%" times={times} values={h.map((p) => p.cpuPercent)} max={100} className="text-caution" />
        <Chart
          range={range}
          title="힙 메모리"
          times={times}
          unit="MB"
          values={h.map((p) => p.heapUsedMb)}
          max={m.current.heapMaxMb || undefined}
          sub={`최대 ${Math.round(m.current.heapMaxMb)}MB 중 ${heapPct.toFixed(0)}%`}
          className="text-signal"
        />
        <Chart
          range={range}
          title="DB 연결 사용"
          times={times}
          unit="개"
          values={h.map((p) => p.dbActive)}
          max={m.current.dbMax || undefined}
          sub={`최대 ${m.current.dbMax}개`}
          className="text-brand"
        />
      </div>
    </>
  )
}

const W = 320
const H = 90

/** 선택한 구간의 꺾은선 하나. 오른쪽 끝이 지금 값 */
function Chart({
  range,
  times,
  count,
  title,
  unit,
  values,
  max,
  sub,
  className,
}: {
  range: MonitoringRange
  times: string[]
  count?: { label: string; unit: string; perSeconds: number }
  title: string
  unit: string
  values: number[]
  max?: number
  sub?: string
  className: string
}) {
  const now = lastOf(values)
  const [hover, setHover] = useState(-1)
  const hi = hover >= 0 && hover < values.length ? hover : -1
  const path = linePath(values, W, H, max)
  return (
    <section aria-label={title} className="rounded-xl border border-line bg-panel p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-text">{title}</h2>
        <p className="tnum text-[20px] font-semibold text-text">
          {now.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}
          <span className="ml-1 text-[13px] font-normal text-text-muted">{unit}</span>
        </p>
      </div>
      {sub && <p className="text-[13px] text-text-muted">{sub}</p>}
      <div
        className="relative"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          setHover(pointIndexAt(box.width > 0 ? (e.clientX - box.left) / box.width : 0, values.length))
        }}
        onPointerLeave={() => setHover(-1)}
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className={cx('mt-3 h-24 w-full overflow-visible', className)}
          preserveAspectRatio="none"
          role="img"
          aria-label={`${title} 최근 ${rangeLabel(range)}`}
        >
          <line x1="0" y1={H} x2={W} y2={H} className="stroke-line" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          {path && (
            <path
              d={path}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {hi >= 0 && (
            <line
              x1={values.length > 1 ? (hi * W) / (values.length - 1) : 0}
              x2={values.length > 1 ? (hi * W) / (values.length - 1) : 0}
              y1="0"
              y2={H}
              className="stroke-text-muted"
              strokeWidth="1"
              strokeDasharray="3 3"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        {hi >= 0 && (
          <div
            role="tooltip"
            className="pointer-events-none absolute top-0 z-10 -translate-y-full whitespace-nowrap rounded-md border border-line bg-panel-raised px-2.5 py-1.5 text-[13px] shadow-lg"
            style={{
              left: `${values.length > 1 ? (hi / (values.length - 1)) * 100 : 0}%`,
              transform: `translate(${hi > values.length / 2 ? '-100%' : '0'}, -100%)`,
            }}
          >
            <p className="text-text-muted">{formatPointTime(times[hi], range)}</p>
            <p className="tnum font-semibold text-text">
              {title} {values[hi].toLocaleString('ko-KR', { maximumFractionDigits: 1 })}
              {unit}
            </p>
            {count && (
              <p className="tnum text-text">
                {count.label} 약 {countIn(values[hi], bucketSeconds(range), count.perSeconds).toLocaleString('ko-KR')}
                {count.unit} ({bucketSeconds(range) >= 60 ? `${bucketSeconds(range) / 60}분` : `${bucketSeconds(range)}초`} 동안)
              </p>
            )}
          </div>
        )}
      </div>
      <div className="mt-1 flex justify-between text-[12px] text-text-muted">
        <span>{rangeLabel(range)} 전</span>
        <span>지금</span>
      </div>
    </section>
  )
}

/** 실전 시험: 추론 서버, 자동 제출, 감독 사진 */
function ExamPanel({ m }: { m: Monitoring }) {
  const { vision: v, autoSubmit: a, frames: f } = m.exam
  return (
    <Panel label="LIVE EXAM" title="실전 시험" reveal bodyClassName="grid gap-5 p-5 lg:grid-cols-3">
      <Group title="추론 서버">
        {v ? (
          <>
            <Stat label="상태" value={VISION_LABEL[v.state]} />
            <Stat label="GPU" value={v.gpuName ?? '—'} />
            <Stat label="켜진 시간" value={v.state === 'OFF' ? '—' : formatUptime(v.uptimeSeconds)} />
            <Stat label="지금까지 요금" value={v.costUsd == null ? '—' : `$${v.costUsd.toFixed(2)}`} />
            <Stat label="시험 중인 응시자" value={`${v.activeParticipants}명`} />
          </>
        ) : (
          <p className="text-[14px] text-text-muted">상태를 읽지 못했습니다.</p>
        )}
      </Group>
      <Group title="자동 제출">
        <Stat label="처리한 회차" value={`${a.closedSessions}개`} />
        <Stat label="자동 제출 인원" value={`${a.submitted}명`} />
        <Stat label="넘기지 못한 응시" value={`${a.failed}건`} />
        <Stat label="재시도 중 회차" value={`${a.retryingSessions}개`} />
        <Stat
          label="처리 지연 평균 / 최대"
          value={a.closedSessions === 0 ? '—' : `${formatMs(a.avgLagMs)} / ${formatMs(a.maxLagMs)}`}
          sub="유예 10초가 끝난 뒤부터"
        />
      </Group>
      <Group title="감독 사진 (서버 켠 뒤 누적)">
        <Stat label="추론 서버로 넘긴 사진" value={`${f.sent.toLocaleString('ko-KR')}장`} />
        <Stat label="버린 사진" value={`${f.dropped.toLocaleString('ko-KR')}장 (${f.droppedPercent}%)`} sub="다음 사진이 와서 덮임" />
        <Stat label="넘기지 못함" value={`${f.failed.toLocaleString('ko-KR')}장`} />
        <Stat label="넘기는 시간 평균 / 최대" value={f.sent === 0 ? '—' : `${formatMs(f.sendAvgMs)} / ${formatMs(f.sendMaxMs)}`} />
      </Group>
    </Panel>
  )
}

/** AI 사용량: 서버를 켠 뒤 누적. 비용은 단가가 설정된 모델만 센 추정값 */
function AiPanel({ ai }: { ai: AiMetrics }) {
  const tokens = ai.tokensIn + ai.tokensOut
  return (
    <Panel label="AI USAGE" title="AI 사용량 (서버 켠 뒤 누적)" reveal bodyClassName="grid gap-5 p-5 lg:grid-cols-2">
      <Group title="호출과 토큰">
        <Stat label="호출 수" value={`${ai.calls.toLocaleString('ko-KR')}회`} />
        <Stat label="실패" value={`${ai.errors.toLocaleString('ko-KR')}회`} />
        <Stat label="평균 응답 시간" value={ai.calls === 0 ? '—' : formatMs(ai.avgMs)} />
        <Stat
          label="토큰 (입력 / 출력)"
          value={`${ai.tokensIn.toLocaleString('ko-KR')} / ${ai.tokensOut.toLocaleString('ko-KR')}`}
          sub={`합계 ${tokens.toLocaleString('ko-KR')}`}
        />
        <Stat
          label="추정 비용"
          value={ai.costUsd == null ? '—' : `$${ai.costUsd.toFixed(2)}`}
          sub={ai.unpricedTokens > 0 ? `단가 없는 모델 토큰 ${ai.unpricedTokens.toLocaleString('ko-KR')}개 제외` : undefined}
        />
      </Group>
      <Group title="용도별">
        {ai.byProvider.length === 0 ? (
          <p className="text-[14px] text-text-muted">아직 AI 호출이 없습니다.</p>
        ) : (
          ai.byProvider.map((u) => (
            <Stat
              key={u.provider}
              label={u.provider}
              value={`${u.calls.toLocaleString('ko-KR')}회`}
              sub={`토큰 ${u.tokens.toLocaleString('ko-KR')}`}
            />
          ))
        )}
      </Group>
    </Panel>
  )
}

/** 그래프 위 점의 시각: 24시간은 날짜까지, 나머지는 시:분:초 */
const formatPointTime = (iso: string | undefined, range: MonitoringRange): string => {
  if (!iso) return ''
  const d = new Date(iso)
  return range === '24h'
    ? d.toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
    : d.toLocaleTimeString('ko-KR', { hour12: false })
}

/** 시:분:초 (한국 시각) */
const formatClock = (ms: number): string => (ms ? new Date(ms).toLocaleTimeString('ko-KR', { hour12: false }) : '—')

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="rounded-lg border border-line bg-panel-raised p-4">
      <h2 className="mb-2 text-[15px] font-semibold text-text">{title}</h2>
      <dl className="flex flex-col gap-2">{children}</dl>
    </section>
  )
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-[13px] text-text-muted">{label}</dt>
      <dd className="tnum text-right text-[15px] font-semibold text-text">
        {value}
        {sub && <span className="block text-[12px] font-normal text-text-muted">{sub}</span>}
      </dd>
    </div>
  )
}
