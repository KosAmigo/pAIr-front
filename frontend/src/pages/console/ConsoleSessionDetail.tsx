import { memo, useEffect, useMemo, useRef, useState, type ClipboardEvent, type CSSProperties, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowDownUp, Camera, CircleAlert, Download, FileUp, Loader2, Pause, Play, Plus, RotateCw, UserPlus, X } from 'lucide-react'
import { cx } from '../../components/cx'
import { DateField, TimeField } from '../../components/PickerFields'
import { useConsoleCrumbs } from '../../components/consoleCrumbs'
import { ErrorState } from '../../components/ErrorState'
import { Button, ScoreChip } from '../../components/ui'
import { visionRequestStateQuery } from '../../data/visionServer'
import { REQUEST_STATE_LABEL } from './visionServerView'
import { ConsoleHero, HeroSep, PillTabs } from './ConsoleHero'
import {
  companyLabel,
  EVENT_LABEL,
  isCameraEvent,
  PSTATE_LABEL,
  stateOf,
  suspectsOf,
  taskTitlesOf,
  unreviewedOf,
  useEnvFailures,
  useLoad,
  useTaskMap,
} from '../../data/consoleSessions'
import { queryKeys } from '../../data/queryKeys'
import {
  consoleApi,
  type AddParticipantsResult,
  type ConsoleTaskSummary,
  type ParticipantView,
  type Phase,
  type ProctorEventView,
  type ResultRow,
  type ResultState,
  type SessionDetail,
  type SessionSummary,
} from '../../consoleApi'
import { Select } from '../../components/Select'
import { ConfirmModal, Modal, RowMenu } from './common'
import { fmtHm, fmtLeft, fmtShort, fmtTime, useNow, useToast } from './format'
import { Loading } from './Loading'
import ProctorPanel from './ProctorPanel'
import { RestoreExpiredLinks } from './RestoreExpiredLinks'
import { EventDot } from './EventDot'
import { EvidenceClipModal } from './EvidenceClip'
import { RiskCell } from './LiveRisk'
import { compareRisk, episodesOf, riskOf, type RiskRow } from './episodes'
import { loadSoundPref, playAlertSound } from './alertSound'
import { RetentionBar } from './RetentionBar'
import { AiCostCard } from './AiCostCard'
import { SessionStatsOverview } from './SessionStatsOverview'
import EnvFailures from './EnvFailures'
import { canManageSessions, useAuth } from '../../auth/auth'
import { ScoringModePicker } from '../../components/ScoringModePicker'
import { CandidateSummaryToggle } from '../../components/CandidateSummaryToggle'
import { SCORING_MODES, scoringModeLabel, scoringModeOf, type ScoringMode } from './scoringMode'
import { useFileDrop } from '../../components/useFileDrop'
import { focusFirst, topCompetencyNames } from '../../data/composeSlots'
import { useSessionComposeOptions } from '../../data/sessionCompose'

type Tab = 'overview' | 'participants' | 'live' | 'envfail' | 'results'
const ITEM_KEYS = [
  ['usage', 'AI 활용력', 20, 'var(--color-branch-2)'],
  ['control', 'AI 통제력', 15, 'var(--color-branch-3)'],
  ['decomposition', '문제 분해력', 10, 'var(--color-branch-4)'],
  ['delegation', '위임 판단력', 10, 'var(--color-comp-7)'],
  ['delivery', 'AI 결과 도출력', 30, 'var(--color-branch-5)'],
  ['potential', '성과 잠재력', 15, 'var(--color-comp-6)'],
] as const
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e))

type Loaded = { d: SessionDetail; skew: number }

/** 초대 메일을 보내는 중인 대상자가 있을 때 다시 불러오는 간격 */
const MAIL_POLL_MS = 2000

export default function ConsoleSessionDetail() {
  const { sessionId } = useParams()
  const id = Number(sessionId)
  const [paused, setPaused] = useState(false)
  const [phaseHint, setPhaseHint] = useState<Phase | null>(null)
  const [mailPending, setMailPending] = useState(false)
  const detail = useLoad<Loaded>(
    Number.isFinite(id) ? queryKeys.consoleSessionDetail(id) : null,
    () => consoleApi.session(id).then((d) => ({ d, skew: Date.parse(d.serverNow) - Date.now() })),
    // 초대 메일은 서버가 따로 보내고 결과를 나중에 적는다. 보내는 중인 대상자가 있는 동안은 자주 다시 불러와 새로고침 없이 결과를 보여 준다
    paused ? undefined : mailPending ? MAIL_POLL_MS : phaseHint === 'LIVE' ? 5000 : 30_000,
  )
  const phase = detail.data?.d.session.phase ?? null
  if (phase !== phaseHint) setPhaseHint(phase)
  const hasPendingMail = detail.data?.d.participants.some((p) => p.inviteStatus === 'PENDING') ?? false
  if (hasPendingMail !== mailPending) setMailPending(hasPendingMail)

  if (!Number.isFinite(id) || (detail.error && !detail.data)) {
    return (
      <div className="flex flex-col items-center gap-4 px-8 py-24 text-center">
        {detail.error ? (
          <ErrorState message={detail.error} onRetry={detail.reload} />
        ) : (
          <>
            <CircleAlert size={28} className="text-text-faint" aria-hidden />
            <p className="text-[15px] text-text-muted">찾을 수 없는 회차입니다.</p>
          </>
        )}
        <Link to="/console/sessions" className="text-[14px] font-semibold text-brand hover:underline">
          회차 목록으로
        </Link>
      </div>
    )
  }
  if (!detail.data) return <Loading text="회차를 불러오는 중" className="py-32" />
  return (
    <Detail
      key={id}
      d={detail.data.d}
      skew={detail.data.skew}
      error={detail.error}
      reload={detail.reload}
      paused={paused}
      setPaused={setPaused}
    />
  )
}

function Detail({
  d,
  skew,
  error,
  reload,
  paused,
  setPaused,
}: {
  d: SessionDetail
  skew: number
  error: string | null
  reload: () => void
  paused: boolean
  setPaused: (f: (v: boolean) => boolean) => void
}) {
  const s = d.session
  useConsoleCrumbs([s.title])
  const now = useNow(1000) + skew
  const tasks = useTaskMap()
  const phase = s.phase
  const [params, setParams] = useSearchParams()
  const fallback: Tab = phase === 'LIVE' ? 'live' : phase === 'ENDED' ? 'results' : 'overview'
  let tab = (params.get('tab') as Tab) || fallback
  if ((tab === 'live' && phase !== 'LIVE') || (tab === 'results' && phase !== 'ENDED')) tab = fallback
  if (tab === 'envfail' && !s.proctoring) tab = fallback
  const setTab = (t: Tab) => setParams({ tab: t }, { replace: true })
  const toast = useToast()

  const entered = d.participants.filter((p) => p.enteredAt).length
  const submitted = d.participants.filter((p) => p.submittedAt).length
  const envFailCount = useEnvFailures(s.proctoring ? s.id : null).data?.length // 점검 미통과 입장자 수(탭 제목에 표시, 5초마다 갱신)

  return (
    <>
      <div className="flex flex-col gap-5 px-8 pt-6">
        {error && <ErrorState compact message={error} onRetry={reload} />}
        <ConsoleHero
          label="회차 요약"
          badge={<PhaseBadge phase={phase} />}
          title={s.title}
          meta={
            <>
              <span>
                {fmtShort(s.startsAt)} – {fmtHm(s.endsAt)}
              </span>
              <HeroSep />
              <span className="font-sans">{taskTitlesOf(tasks.map, s.taskIds)}</span>
              {s.proctoring && (
                <>
                  <HeroSep />
                  <span className="inline-flex items-center gap-1 font-sans">
                    <Camera size={14} aria-hidden /> 감독
                  </span>
                </>
              )}
            </>
          }
          stats={[
            { label: 'INVITED', value: d.participants.length, unit: '명' },
            { label: 'ENTERED', value: entered, unit: '명' },
            { label: 'SUBMITTED', value: submitted, unit: '명', tone: 'signal' },
            { label: 'UNREVIEWED', value: s.unreviewedEvents, unit: '건', tone: 'caution' },
          ]}
        />
        <PillTabs
          id="session-tab"
          label="회차 화면"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'overview', label: '개요' },
            {
              value: 'participants',
              label: (
                <>
                  대상자 <span className="tnum font-mono text-[13px] opacity-80">{d.participants.length}</span>
                </>
              ),
            },
            {
              value: 'live',
              label: '실시간 현황',
              disabled: phase !== 'LIVE',
              hint: phase !== 'LIVE' ? '진행 중일 때만 볼 수 있습니다' : undefined,
            },
            ...(s.proctoring
              ? [
                  {
                    value: 'envfail' as const,
                    label: (
                      <>
                        점검 미통과 {envFailCount != null && <span className="tnum font-mono text-[13px] opacity-80">{envFailCount}</span>}
                      </>
                    ),
                  },
                ]
              : []),
            {
              value: 'results',
              label: '결과',
              disabled: phase !== 'ENDED',
              hint: phase !== 'ENDED' ? '회차가 끝나면 볼 수 있습니다' : undefined,
            },
          ]}
        />
      </div>
      <div className="p-8">
        {tab === 'overview' && <Overview s={s} tasks={tasks.map} participants={d.participants.length} reload={reload} toast={toast.show} />}
        {tab === 'participants' && <Participants s={s} participants={d.participants} reload={reload} toast={toast.show} />}
        {tab === 'live' && <Live d={d} now={now} paused={paused} setPaused={setPaused} reload={reload} toast={toast.show} />}
        {tab === 'envfail' && <EnvFailures s={s} participants={d.participants} />}
        {tab === 'results' && <Results s={s} />}
      </div>
      {toast.node}
    </>
  )
}

function PhaseBadge({ phase }: { phase: Phase }) {
  return phase === 'LIVE' ? (
    <span
      className="glow-stage inline-flex h-6 items-center gap-1.5 rounded-full bg-stage-alert/15 px-2.5 text-[13px] font-semibold text-stage-alert"
      style={{ '--glow': 'var(--color-stage-alert)' } as CSSProperties}
    >
      <i className="rec-pulse size-1.5 rounded-full bg-stage-alert" aria-hidden /> 진행 중
    </span>
  ) : phase === 'UPCOMING' ? (
    <span className="inline-flex h-6 items-center rounded-full bg-stage-blue/15 px-2.5 text-[13px] font-semibold text-stage-blue">
      예정
    </span>
  ) : (
    <span className="inline-flex h-6 items-center rounded-full bg-stage-raised px-2.5 text-[13px] font-semibold text-stage-muted">
      {phase === 'CANCELED' ? '취소됨' : '종료'}
    </span>
  )
}

function Overview({
  s,
  tasks,
  participants,
  reload,
  toast,
}: {
  s: SessionSummary
  tasks: Map<string, ConsoleTaskSummary>
  participants: number
  reload: () => void
  toast: (t: string) => void
}) {
  const canManage = canManageSessions(useAuth().user?.role)
  const [editing, setEditing] = useState(false)
  const [canceling, setCanceling] = useState(false)
  const focusInfo = useSessionComposeOptions().data?.focuses.find((f) => f.key === s.focus)
  const rows: [string, ReactNode][] = [
    [
      '회사',
      <Link key="co" to={`/console/companies/${s.companyId}`} className="text-brand hover:underline">
        {companyLabel(s.companyName)}
      </Link>,
    ],
    [
      '과제',
      <ol key="t" className="flex flex-col gap-1">
        {s.taskIds.map((id, i) => (
          <li key={id} className="flex items-center gap-2">
            <span className="tnum font-mono text-[12px] text-text-muted">{i + 1}</span>
            <Link to={`/console/tasks/${id}`} className="text-brand hover:underline">
              {tasks.get(id)?.title ?? id}
            </Link>
            {tasks.get(id) && <span className="tnum font-mono text-[12px] text-text-muted">{tasks.get(id)!.minutes}분</span>}
          </li>
        ))}
      </ol>,
    ],
    [
      '일시',
      <span key="d" className="tnum font-mono">
        {fmtTime(s.startsAt)} – {fmtHm(s.endsAt)}
      </span>,
    ],
    ...(s.serverVision && s.proctoring && s.phase !== 'CANCELED'
      ? ([['추론 서버', <VisionRequestBadge key="vr" sessionId={s.id} />]] as [string, ReactNode][])
      : []),
    [
      '감독',
      s.proctoring
        ? s.serverVision
          ? '사용 (서버 추론: 웹캠·휴대폰 카메라 + 브라우저 이탈 감지)'
          : '사용 (브라우저 이탈 감지만, 카메라 사용 안 함)'
        : '사용 안 함',
    ],
    ...(focusInfo
      ? ([
          [
            '중점',
            <span key="fo" className="font-semibold">
              {focusInfo.label} <span className="font-normal text-text-muted">{topCompetencyNames(focusInfo.competencies).join(', ')}</span>
            </span>,
          ],
        ] as [string, ReactNode][])
      : []),
    ['채점 방식', scoringModeLabel(s.scoringMode) + ' · ' + SCORING_MODES.find((m) => m.value === scoringModeOf(s.scoringMode))!.hint],
    [
      '만든 시각',
      <span key="m" className="tnum font-mono">
        {fmtTime(s.createdAt)}
      </span>,
    ],
    ...(s.canceledAt
      ? ([
          [
            '취소한 시각',
            <span key="c" className="tnum font-mono">
              {fmtTime(s.canceledAt)}
            </span>,
          ],
        ] as [string, ReactNode][])
      : []),
  ]
  return (
    <div className="flex flex-col gap-6">
      {/* 개요에서 먼저 볼 것은 회차 설정(일시·감독·채점 방식)이다. AI 비용은 그 아래에 둔다 */}
      <section className="overflow-hidden rounded-xl border border-line bg-panel shadow-sm">
        <header className="flex h-10 items-center border-b border-line px-4">
          <span className="label">SETTINGS</span>
          {s.phase === 'UPCOMING' && canManage && (
            <div className="ml-auto flex gap-1">
              <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
                회차 수정
              </Button>
              <Button size="sm" variant="danger" onClick={() => setCanceling(true)}>
                회차 취소
              </Button>
            </div>
          )}
        </header>
        <dl className="grid grid-cols-[160px_1fr] text-[15px]">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="border-b border-line px-4 py-3 text-[14px] font-semibold text-text-muted last:border-0">{k}</dt>
              <dd className="border-b border-line px-4 py-3 text-text">{v}</dd>
            </div>
          ))}
        </dl>
        {s.phase !== 'UPCOMING' && <p className="px-4 py-3 text-[13px] text-text-muted">시작했거나 취소한 회차는 수정할 수 없습니다.</p>}
      </section>
      <AiCostCard sessionId={s.id} />
      {editing && (
        <EditModal
          s={s}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false)
            toast('회차를 수정했습니다')
            reload()
          }}
        />
      )}
      {canceling && (
        <ConfirmModal
          title="회차를 취소할까요?"
          danger
          confirm="회차 취소"
          onClose={() => setCanceling(false)}
          onConfirm={() => {
            setCanceling(false)
            consoleApi.cancelSession(s.id).then(
              () => {
                toast('회차를 취소했습니다')
                reload()
              },
              (e: unknown) => toast(`취소하지 못했습니다: ${errText(e)}`),
            )
          }}
          body={`「${s.title}」을 취소합니다. 대상자 ${participants}명이 받은 입장 링크는 더 이상 쓸 수 없습니다.`}
        />
      )}
    </div>
  )
}

const p2 = (n: number) => String(n).padStart(2, '0')
/** ISO 시각 → datetime-local 입력값 (브라우저 시간대) */
/** 서버 추론 감독 회차의 추론 서버 준비 상태 (읽기 전용: 대기 중 / 준비됨) */
function VisionRequestBadge({ sessionId }: { sessionId: number }) {
  const q = useQuery(visionRequestStateQuery(sessionId))
  const state = q.data?.state
  if (!state || state === 'NONE') return <span className="text-text-muted">—</span>
  return (
    <span
      role="status"
      className={cx(
        'inline-flex h-6 items-center rounded-full px-2.5 text-[13px] font-semibold',
        state === 'READY' ? 'bg-signal-dim text-signal' : 'bg-brand-dim text-brand',
      )}
    >
      {REQUEST_STATE_LABEL[state]}
    </span>
  )
}

function toLocalInput(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`
}

/** 'YYYY-MM-DDTHH:mm' 값을 날짜·시각 선택기 한 쌍으로 편집 */
function DateTimeRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [d = '', t = ''] = value.split('T')
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[14px] font-semibold text-text">{label}</span>
      <div className="flex flex-wrap items-center gap-2">
        <DateField label={`${label} 날짜`} value={d} onChange={(v) => onChange(`${v}T${t || '00:00'}`)} />
        <TimeField label={`${label} 시각`} value={t} onChange={(v) => onChange(`${d}T${v}`)} />
      </div>
    </div>
  )
}

function EditModal({ s, onClose, onSaved }: { s: SessionSummary; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(s.title)
  const [proctoring, setProctoring] = useState(s.proctoring)
  const [serverVision, setServerVision] = useState(s.serverVision === true)
  const [scoringMode, setScoringMode] = useState<ScoringMode>(scoringModeOf(s.scoringMode))
  const [summaryVisible, setSummaryVisible] = useState(s.candidateSummaryVisible === true)
  const [start, setStart] = useState(() => toLocalInput(s.startsAt))
  const [end, setEnd] = useState(() => toLocalInput(s.endsAt))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const startMs = new Date(start).getTime()
  const endMs = new Date(end).getTime()
  const timeError =
    isNaN(startMs) || isNaN(endMs) ? '시작·종료 일시를 입력하세요' : endMs <= startMs ? '종료가 시작보다 늦어야 합니다' : null
  const rescheduled = !timeError && (startMs !== Date.parse(s.startsAt) || endMs !== Date.parse(s.endsAt))
  const save = () => {
    setSaving(true)
    setError(null)
    const startsAt = rescheduled ? new Date(startMs).toISOString() : s.startsAt
    const endsAt = rescheduled ? new Date(endMs).toISOString() : s.endsAt
    const vision = serverVision !== (s.serverVision === true) ? { serverVision } : {}
    const mode = scoringMode !== scoringModeOf(s.scoringMode) ? { scoringMode } : {}
    const summary = summaryVisible !== (s.candidateSummaryVisible === true) ? { candidateSummaryVisible: summaryVisible } : {}
    // companyId: 관리자 수정은 회사 번호가 꼭 있어야 한다(백엔드 companyFor). 매니저는 백엔드가 자기 회사로 덮어쓴다
    consoleApi
      .updateSession(s.id, {
        companyId: s.companyId,
        title: title.trim(),
        startsAt,
        endsAt,
        proctoring,
        taskIds: s.taskIds,
        ...vision,
        ...mode,
        ...summary,
      })
      .then(onSaved, (e: unknown) => {
        setSaving(false)
        setError(errText(e))
      })
  }
  return (
    <Modal
      title="회차 수정"
      onClose={onClose}
      actions={
        <>
          <Button variant="ghost" onClick={onClose}>
            취소
          </Button>
          <Button variant="primary" disabled={!title.trim() || !!timeError || saving} onClick={save}>
            {saving && <Loader2 size={14} className="animate-spin" aria-hidden />} 저장
          </Button>
        </>
      }
    >
      <label className="flex flex-col gap-1.5 text-[14px] font-semibold text-text">
        회차 이름
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="h-10 rounded-sm border border-line-strong bg-panel px-3 text-[15px] font-normal outline-none focus:border-brand"
        />
      </label>
      <label className="mt-4 flex items-center gap-2 text-[14px] text-text">
        <input
          type="checkbox"
          checked={proctoring}
          onChange={(e) => setProctoring(e.target.checked)}
          className="size-4 accent-[var(--color-brand)]"
        />
        감독 사용
      </label>
      <label className="mt-3 flex items-center gap-2 text-[14px] text-text">
        <input
          type="checkbox"
          checked={serverVision}
          onChange={(e) => setServerVision(e.target.checked)}
          className="size-4 accent-[var(--color-brand)]"
        />
        서버 추론 감독 (감독 사용일 때만 적용)
      </label>
      <div className="mt-4 flex flex-col gap-1.5">
        <span className="text-[14px] font-semibold text-text">채점 방식</span>
        <ScoringModePicker value={scoringMode} onChange={setScoringMode} />
      </div>
      <div className="mt-4">
        <CandidateSummaryToggle checked={summaryVisible} onChange={setSummaryVisible} />
      </div>
      <div className="mt-4 flex flex-col gap-3">
        <DateTimeRow label="시작 일시" value={start} onChange={setStart} />
        <DateTimeRow label="종료 일시" value={end} onChange={setEnd} />
      </div>
      {timeError && <p className="mt-2 text-[13px] text-alert">{timeError}</p>}
      {rescheduled && (
        <p className="mt-3 text-[13px] text-text-muted">
          일시를 바꾸면 대상자 전원에게 바뀐 일시로 초대 메일이 다시 나가고, 이전 입장 링크는 쓸 수 없게 됩니다.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 flex items-center gap-1.5 text-[13px] text-alert">
          <CircleAlert size={14} aria-hidden /> {error}
        </p>
      )}
    </Modal>
  )
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
type PersonRow = { name: string; email: string }
const BLANK: PersonRow = { name: '', email: '' }

/** 붙여 넣은 글(엑셀 여러 줄, "이름, 이메일", 탭 구분)을 사람 행으로 나눈다. 이메일이 앞에 와도 된다 */
function splitPasted(text: string): PersonRow[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const [a = '', b = ''] = line.split(/[,\t]/).map((x) => x.trim())
      return EMAIL.test(a) ? { name: b, email: a } : { name: a, email: b }
    })
}

/** 표의 각 행을 검사한다. 둘 다 빈 행은 건너뛴다(index 는 표의 행 번호) */
function checkRows(rows: PersonRow[], existing: string[]) {
  const seen = new Set<string>()
  return rows.flatMap((r, index) => {
    const name = r.name.trim()
    const email = r.email.trim().toLowerCase()
    if (!name && !email) return []
    const status: 'ok' | 'bad' | 'dup' = !name || !EMAIL.test(email) ? 'bad' : existing.includes(email) || seen.has(email) ? 'dup' : 'ok'
    seen.add(email)
    return [{ index, name, email, status }]
  })
}

function AddResult({ r, dry }: { r: AddParticipantsResult; dry?: boolean }) {
  return (
    <div className="rounded-sm border border-line text-[13px]">
      <p className="border-b border-line px-3 py-1.5 font-semibold text-text">
        {dry ? '등록 가능' : '등록'} <span className="tnum font-mono text-signal">{r.added}</span>명
        {r.rejected.length > 0 && (
          <>
            {' '}
            │ 제외 <span className="tnum font-mono text-alert">{r.rejected.length}</span>명
          </>
        )}
      </p>
      {r.rejected.length > 0 && (
        <ul className="max-h-[160px] divide-y divide-line overflow-auto">
          {r.rejected.map((x, i) => (
            <li key={i} className="flex items-center gap-3 bg-alert/6 px-3 py-1.5">
              {x.line > 0 && <span className="tnum font-mono text-[12px] text-text-muted">{x.line}행</span>}
              <span className="w-20 truncate text-text">{x.name || '—'}</span>
              <span className="flex-1 truncate font-mono text-text-muted">{x.email || '—'}</span>
              <span className="text-alert">{x.reason}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function inviteCell(p: ParticipantView) {
  if (p.inviteStatus === 'FAILED')
    return (
      <span className="text-alert" title={p.inviteError ?? undefined}>
        메일 실패
      </span>
    )
  if (p.inviteStatus === 'PENDING') return <span className="text-text-faint">보내는 중</span>
  return <span className="text-text-muted">{fmtShort(p.remindedAt ?? p.invitedAt)}</span>
}

/** 대상자 입력 표: 이름·이메일 칸, 행 추가·삭제. 여러 줄을 붙여 넣으면 행으로 펼친다 */
function PeopleTable({
  rows,
  setRows,
  statusOf,
}: {
  rows: PersonRow[]
  setRows: (f: (rows: PersonRow[]) => PersonRow[]) => void
  statusOf: Map<number, 'ok' | 'bad' | 'dup'>
}) {
  const tableRef = useRef<HTMLTableElement>(null)
  const bad = rows.flatMap((_, i) => (statusOf.get(i) === 'bad' ? [i + 1] : []))
  const dup = rows.flatMap((_, i) => (statusOf.get(i) === 'dup' ? [i + 1] : []))
  const focusCell = (row: number, col: 'name' | 'email') =>
    requestAnimationFrame(() => tableRef.current?.querySelector<HTMLInputElement>(`input[data-cell="${row}-${col}"]`)?.focus())
  const edit = (i: number, key: keyof PersonRow, value: string) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [key]: value } : r)))
  const addRow = () => {
    setRows((rs) => [...rs, BLANK])
    focusCell(rows.length, 'name')
  }
  const removeRow = (i: number) => setRows((rs) => (rs.length === 1 ? [BLANK] : rs.filter((_, j) => j !== i)))
  function paste(i: number, e: ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData('text')
    if (!/[\n\t,]/.test(text.trim())) return // 한 칸짜리 값은 그대로 붙인다
    e.preventDefault()
    const pasted = splitPasted(text)
    // 지금 행이 비어 있으면 그 자리부터 채우고, 아니면 아래에 끼워 넣는다
    setRows((rs) => {
      const empty = !rs[i].name.trim() && !rs[i].email.trim()
      return [...rs.slice(0, empty ? i : i + 1), ...pasted, ...rs.slice(i + 1)]
    })
  }
  const cell =
    'h-9 w-full min-w-0 rounded-sm border border-transparent bg-transparent px-2 text-[14px] text-text outline-none placeholder:text-text-faint hover:border-line focus:border-brand focus:bg-panel'
  return (
    <div className="overflow-hidden rounded-sm border border-line-strong">
      <table ref={tableRef} className="w-full table-fixed text-[14px]" aria-label="추가할 대상자" aria-describedby="people-help">
        <thead className="bg-panel-raised text-[12px] text-text-muted">
          <tr className="h-8 text-left">
            <th scope="col" className="w-8 px-2 text-center font-normal">
              #
            </th>
            <th scope="col" className="w-[30%] px-2 font-normal">
              이름
            </th>
            <th scope="col" className="px-2 font-normal">
              이메일
            </th>
            <th scope="col" className="w-7">
              <span className="sr-only">상태</span>
            </th>
            <th scope="col" className="w-9">
              <span className="sr-only">삭제</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const st = statusOf.get(i)
            return (
              <tr key={i} className={cx('border-t border-line', st === 'bad' && 'bg-alert/6', st === 'dup' && 'bg-caution/6')}>
                <td className="tnum px-2 text-center font-mono text-[12px] text-text-faint">{i + 1}</td>
                <td className="px-1 py-1">
                  <input
                    data-cell={`${i}-name`}
                    aria-label={`${i + 1}번째 이름`}
                    value={r.name}
                    placeholder="홍길동"
                    onChange={(e) => edit(i, 'name', e.target.value)}
                    onPaste={(e) => paste(i, e)}
                    className={cell}
                  />
                </td>
                <td className="px-1 py-1">
                  <input
                    data-cell={`${i}-email`}
                    aria-label={`${i + 1}번째 이메일`}
                    type="email"
                    value={r.email}
                    placeholder="gildong@example.com"
                    onChange={(e) => edit(i, 'email', e.target.value)}
                    onPaste={(e) => paste(i, e)}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter') return
                      e.preventDefault()
                      if (i === rows.length - 1) addRow()
                      else focusCell(i + 1, 'name')
                    }}
                    className={cx(cell, 'font-mono text-[13px]')}
                  />
                </td>
                <td className="text-center">
                  {/* 좁은 패널에서도 이메일 칸이 넓도록 상태는 아이콘으로, 뜻은 표 아래 요약과 title 로 */}
                  {st === 'bad' && (
                    <CircleAlert size={15} className="inline text-alert" role="img" aria-label="형식 오류">
                      <title>형식 오류</title>
                    </CircleAlert>
                  )}
                  {st === 'dup' && (
                    <CircleAlert size={15} className="inline text-caution" role="img" aria-label="이미 초대됨">
                      <title>이미 초대됨</title>
                    </CircleAlert>
                  )}
                </td>
                <td className="px-1">
                  <button
                    type="button"
                    aria-label={`${i + 1}번째 행 삭제`}
                    onClick={() => removeRow(i)}
                    className="inline-flex size-7 items-center justify-center rounded-md text-text-muted hover:bg-panel-raised hover:text-text"
                  >
                    <X size={14} aria-hidden />
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <button
        type="button"
        onClick={addRow}
        className="flex h-9 w-full items-center justify-center gap-1.5 border-t border-line text-[13px] font-semibold text-text-muted hover:bg-panel-raised hover:text-text"
      >
        <Plus size={14} aria-hidden /> 행 추가
      </button>
      {(bad.length > 0 || dup.length > 0) && (
        <p className="flex flex-wrap gap-x-3 border-t border-line px-3 py-1.5 text-[12px]">
          {bad.length > 0 && <span className="text-alert">형식 오류 {bad.join(', ')}행 (이름과 올바른 이메일이 필요합니다)</span>}
          {dup.length > 0 && <span className="text-caution">이미 초대됨 {dup.join(', ')}행</span>}
        </p>
      )}
    </div>
  )
}

function Participants({
  s,
  participants,
  reload,
  toast,
}: {
  s: SessionSummary
  participants: ParticipantView[]
  reload: () => void
  toast: (t: string) => void
}) {
  const canManage = canManageSessions(useAuth().user?.role)
  const open = s.phase === 'UPCOMING' || s.phase === 'LIVE'
  const [rows, setRows] = useState<PersonRow[]>([BLANK])
  const fileRef = useRef<HTMLInputElement>(null)
  const checked = useMemo(
    () =>
      checkRows(
        rows,
        participants.map((p) => p.email.toLowerCase()),
      ),
    [rows, participants],
  )
  const ok = checked.filter((r) => r.status === 'ok')
  const statusOf = new Map(checked.map((r) => [r.index, r.status]))
  const [removing, setRemoving] = useState<ParticipantView | null>(null)
  const [busy, setBusy] = useState(false)
  const csvError = (useLocation().state as { csvError?: string } | null)?.csvError
  const [error, setError] = useState<string | null>(csvError ? `CSV 대상자를 등록하지 못했습니다: ${csvError}` : null)
  const [result, setResult] = useState<AddParticipantsResult | null>(null)
  const [csv, setCsv] = useState<{ file: File; preview: AddParticipantsResult } | null>(null)

  const run = <T,>(p: Promise<T>, done: (v: T) => void) => {
    setBusy(true)
    setError(null)
    p.then(
      (v) => {
        setBusy(false)
        done(v)
      },
      (e: unknown) => {
        setBusy(false)
        setError(errText(e))
      },
    )
  }

  const previewFile = (f: File) => {
    setResult(null)
    run(consoleApi.importCsv(s.id, f, true), (preview) => setCsv({ file: f, preview }))
  }
  const drop = useFileDrop(previewFile, busy)

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {open && canManage && (
        <section
          {...drop.dropProps}
          className={`flex h-fit flex-col gap-3 rounded-md border bg-panel p-5 shadow-sm ${drop.dragging ? 'border-brand ring-2 ring-brand/40' : 'border-line'}`}
        >
          <div className="flex items-center gap-2">
            <span className="label">INVITE</span>
            <h2 className="text-[16px] font-semibold text-text">대상자 추가</h2>
          </div>
          <p id="people-help" className="text-[13px] text-text-muted">
            한 행에 한 명씩 이름과 이메일을 적거나, 엑셀에서 여러 줄을 복사해 아무 칸에 붙여 넣으세요. CSV를 올려도 됩니다. 등록하면
            사람마다 다른 입장 링크가 메일로 나갑니다.
          </p>
          {drop.dragging && <p className="text-[13px] font-medium text-brand">여기에 놓으면 엑셀·CSV를 올립니다.</p>}
          {drop.error && (
            <p role="alert" className="text-[13px] text-alert">
              {drop.error}
            </p>
          )}
          <PeopleTable rows={rows} setRows={setRows} statusOf={statusOf} />
          <div className="flex items-center gap-2">
            <Button size="sm" disabled={busy} onClick={() => fileRef.current?.click()}>
              <FileUp size={14} aria-hidden /> 엑셀·CSV 올리기
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                consoleApi.templateXlsxUrl().then(
                  (url) => {
                    const a = document.createElement('a')
                    a.href = url
                    a.download = '대상자_양식.xlsx'
                    a.click()
                    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
                  },
                  (e: unknown) => setError(errText(e)),
                )
              }
            >
              <Download size={14} aria-hidden /> 양식 받기
            </Button>
            {busy && <Loader2 size={16} className="animate-spin text-brand" aria-label="처리 중" />}
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) previewFile(f)
              }}
            />
          </div>
          {csv && (
            <div className="flex flex-col gap-2">
              <p className="flex items-center gap-2 text-[13px] text-text-muted">
                <span className="truncate font-mono text-text">{csv.file.name}</span> 미리 보기
                <button
                  type="button"
                  aria-label="CSV 빼기"
                  onClick={() => setCsv(null)}
                  className="ml-auto inline-flex size-6 items-center justify-center rounded-md hover:bg-panel-raised"
                >
                  <X size={14} aria-hidden />
                </button>
              </p>
              <AddResult r={csv.preview} dry />
              <Button
                variant="primary"
                disabled={busy || csv.preview.added === 0}
                onClick={() =>
                  run(consoleApi.importCsv(s.id, csv.file, false), (r) => {
                    setCsv(null)
                    setResult(r)
                    toast(`${r.added}명을 등록하고 초대 메일을 보냈습니다`)
                    reload()
                  })
                }
              >
                <UserPlus size={16} aria-hidden /> CSV로 {csv.preview.added}명 등록
              </Button>
            </div>
          )}
          {checked.length > 0 && (
            <Button
              variant="primary"
              disabled={ok.length === 0 || busy}
              onClick={() =>
                run(
                  consoleApi.addParticipants(
                    s.id,
                    ok.map(({ name, email }) => ({ name, email })),
                  ),
                  (r) => {
                    setRows([BLANK])
                    setResult(r)
                    toast(`${r.added}명을 등록하고 초대 메일을 보냈습니다`)
                    reload()
                  },
                )
              }
            >
              <UserPlus size={16} aria-hidden /> {ok.length}명 초대하기
            </Button>
          )}
          {result && result.rejected.length > 0 && <AddResult r={result} />}
          {error && (
            <p role="alert" className="flex items-center gap-1.5 text-[13px] text-alert">
              <CircleAlert size={14} aria-hidden /> {error}
            </p>
          )}
        </section>
      )}

      <section
        className={cx('h-fit overflow-hidden rounded-md border border-line bg-panel shadow-sm', !(open && canManage) && 'xl:col-span-2')}
      >
        <header className="flex h-10 items-center gap-2 border-b border-line px-4">
          <span className="label">PARTICIPANTS</span>
          <span className="tnum ml-auto font-mono text-[12px] text-text-muted">
            입장 {participants.filter((p) => p.enteredAt).length} / 초대 {participants.length}
          </span>
        </header>
        {participants.length === 0 ? (
          <p className="py-16 text-center text-[14px] text-text-muted">아직 초대한 대상자가 없습니다.</p>
        ) : (
          <table className="w-full text-[14px]">
            <thead>
              <tr className="h-9 border-b border-line text-left">
                {['이름', '이메일', '초대 메일', '입장', ''].map((h) => (
                  <th key={h} className="px-4 text-[13px] font-semibold text-text-muted">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {participants.map((p) => (
                <tr key={p.id} className="h-11 border-b border-line last:border-0">
                  <td className="px-4 font-medium text-text">{p.name}</td>
                  <td className="px-4 font-mono text-[13px] text-text-muted">{p.email}</td>
                  <td className="tnum px-4 font-mono text-[13px]">{inviteCell(p)}</td>
                  <td className="tnum px-4 font-mono text-[13px]">
                    {p.enteredAt ? (
                      <span className="text-text">{fmtShort(p.enteredAt)}</span>
                    ) : (
                      <span className="text-text-faint">미입장</span>
                    )}
                  </td>
                  <td className="w-12 px-2">
                    {canManage && (
                      <RowMenu
                        label={`${p.name} 메뉴`}
                        items={[
                          {
                            text: '메일 다시 보내기',
                            disabled: !open,
                            onClick: () =>
                              consoleApi.resendInvite(s.id, p.id).then(
                                () => {
                                  toast(`${p.email}로 다시 보냈습니다`)
                                  reload()
                                },
                                (e: unknown) => toast(`보내지 못했습니다: ${errText(e)}`),
                              ),
                          },
                          { text: '명단에서 빼기', danger: true, disabled: !!p.enteredAt || !open, onClick: () => setRemoving(p) },
                        ]}
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      {removing && (
        <ConfirmModal
          title="명단에서 뺄까요?"
          danger
          confirm="빼기"
          onClose={() => setRemoving(null)}
          onConfirm={() => {
            const p = removing
            setRemoving(null)
            consoleApi.removeParticipant(s.id, p.id).then(
              () => {
                toast(`${p.name}을(를) 명단에서 뺐습니다`)
                reload()
              },
              (e: unknown) => toast(`빼지 못했습니다: ${errText(e)}`),
            )
          }}
          body={`${removing.name}(${removing.email})의 입장 링크를 더 이상 쓸 수 없게 됩니다.`}
        />
      )}
    </div>
  )
}

const STATE_STYLE: Record<ResultState, { dot: string; text: string }> = {
  NOT_ENTERED: { dot: 'bg-text-faint', text: 'text-text-faint' },
  WAITING: { dot: 'bg-info', text: 'text-info' },
  SOLVING: { dot: 'bg-brand', text: 'text-brand' },
  SUBMITTED: { dot: 'bg-signal', text: 'text-signal' },
}
const STATES: ResultState[] = ['NOT_ENTERED', 'WAITING', 'SOLVING', 'SUBMITTED']
function StateDot({ state }: { state: ResultState }) {
  const st = STATE_STYLE[state]
  return (
    <span className={cx('inline-flex items-center gap-1.5 text-[14px] font-medium', st.text)}>
      <i className={cx('size-2 rounded-full', st.dot, state === 'SOLVING' && 'rec-pulse')} aria-hidden />
      {PSTATE_LABEL[state]}
    </span>
  )
}

function Live({
  d,
  now,
  paused,
  setPaused,
  reload,
  toast,
}: {
  d: SessionDetail
  now: number
  paused: boolean
  setPaused: (f: (v: boolean) => boolean) => void
  reload: () => void
  toast: (t: string) => void
}) {
  const s = d.session
  const ev = useLoad<{ list: ProctorEventView[]; at: string }>(
    queryKeys.consoleLiveEvents(s.id),
    () => consoleApi.events(s.id).then((list) => ({ list, at: new Date().toISOString() })),
    paused ? undefined : 5000,
  )
  const events = useMemo(() => ev.data?.list ?? [], [ev.data])
  const [liveParams] = useSearchParams()
  const [open, setOpen] = useState<number | null>(() => Number(liveParams.get('p')) || null) // 점검 미통과 탭에서 넘어온 응시자
  // 응시자별 이벤트: 표의 빨간 점이 자기 응시자 기록만 보여 준다
  const byParticipant = useMemo(() => {
    const m = new Map<number, ProctorEventView[]>()
    for (const e of events) m.set(e.participantId, [...(m.get(e.participantId) ?? []), e])
    return m
  }, [events])

  const [seen, setSeen] = useState<{ ids: Set<number>; fresh: Set<number> } | null>(null)
  if (ev.data && (!seen || events.some((e) => !seen.ids.has(e.id)))) {
    const ids = new Set(events.map((e) => e.id))
    setSeen({ ids, fresh: seen ? new Set(events.filter((e) => !seen.ids.has(e.id)).map((e) => e.id)) : new Set() })
  }
  const fresh = seen?.fresh ?? new Set<number>()

  // 봐야 할 순서: 지금 일어나는 중 → 알림 묶음 대기 → 판단 대기 많은 순 → 최근 순 (등록 순으로 되돌릴 수 있다)
  const [riskSort, setRiskSort] = useState(true)
  const episodes = useMemo(() => episodesOf(events), [events])
  const risks = new Map(d.participants.map((p) => [p.id, riskOf(p.id, episodes, now)]))
  const rows = riskSort
    ? [...d.participants].sort((a, b) => compareRisk(risks.get(a.id) as RiskRow, risks.get(b.id) as RiskRow))
    : d.participants
  // 알림음은 새 알림 묶음(심각 유형·카메라+브라우저 겹침·30초 넘는 사건)이 생길 때만. 서랍을 열었으면 서랍이 울린다
  const alertKeys = useMemo(() => episodes.filter((ep) => ep.alerting).map((ep) => ep.key), [episodes])
  const heardAlerts = useRef<Set<number> | null>(null)
  useEffect(() => {
    const before = heardAlerts.current
    heardAlerts.current = new Set(alertKeys)
    if (before && open === null && loadSoundPref() && alertKeys.some((k) => !before.has(k))) playAlertSound()
  }, [alertKeys, open])
  const lastCam = useMemo(() => {
    const m = new Map<number, ProctorEventView>()
    for (const e of events) {
      const prev = m.get(e.participantId)
      if (isCameraEvent(e) && (!prev || Date.parse(e.startedAt) >= Date.parse(prev.startedAt))) m.set(e.participantId, e)
    }
    return m
  }, [events])
  const [evidence, setEvidence] = useState<ProctorEventView | null>(null)

  const left = Date.parse(s.endsAt) - now
  const total = Date.parse(s.endsAt) - Date.parse(s.startsAt)
  const counts = (st: ResultState) => d.participants.filter((p) => stateOf(p) === st).length
  const opened = d.participants.find((p) => p.id === open)

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-wrap items-center gap-8 rounded-md border border-line bg-panel px-6 py-5 shadow-sm">
        <div>
          <p className="label">REMAINING</p>
          <p
            className={cx(
              'tnum font-mono text-[56px] leading-[60px] font-semibold',
              left <= 3 * 60_000 ? 'text-alert' : left <= 10 * 60_000 ? 'text-caution' : 'text-text',
            )}
          >
            {fmtLeft(left)}
          </p>
          <div className="mt-2 h-1 w-64 overflow-hidden rounded-full bg-panel-raised">
            <div
              className="bg-brand-gradient h-full w-full origin-left transition-transform duration-500"
              style={{ transform: `scaleX(${Math.min(1, Math.max(0, (total - left) / total))})` }}
            />
          </div>
        </div>
        <ul className="flex flex-wrap gap-2">
          {STATES.map((st) => (
            <li key={st} className="flex items-center gap-2 rounded-md border border-line px-3 py-2">
              <StateDot state={st} />
              <span className="tnum font-mono text-[18px] font-semibold text-text">{counts(st)}</span>
            </li>
          ))}
        </ul>
        <div className="ml-auto flex items-center gap-3">
          {ev.data && <span className="tnum font-mono text-[12px] text-text-faint">{fmtTime(ev.data.at).slice(11)} 갱신</span>}
          <RestoreExpiredLinks session={s} participants={d.participants} reload={reload} toast={toast} />
          <Button size="sm" onClick={() => setPaused((v) => !v)} aria-pressed={paused}>
            {paused ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />}
            {paused ? '자동 갱신 다시 켜기' : '자동 갱신 멈춤'}
          </Button>
        </div>
      </section>
      {ev.error && <ErrorState compact message={ev.error} onRetry={ev.reload} />}

      <div>
        <section className="overflow-hidden rounded-md border border-line bg-panel shadow-sm">
          <header className="flex h-10 items-center border-b border-line px-4">
            <span className="label">PARTICIPANTS</span>
            {s.proctoring && (
              <span className="ml-auto inline-flex items-center gap-1.5 text-[12px] text-text-muted">
                <i className="size-2 rounded-full bg-alert" aria-hidden /> 빨간 점을 누르면 이벤트 기록
              </span>
            )}
            <Button
              size="sm"
              className={cx('w-[92px]', s.proctoring ? 'ml-3' : 'ml-auto')}
              onClick={() => setRiskSort((v) => !v)}
              aria-pressed={riskSort}
            >
              <ArrowDownUp size={14} aria-hidden /> {riskSort ? '위험 순' : '등록 순'}
            </Button>
          </header>
          {d.participants.length === 0 ? (
            <p className="py-16 text-center text-[14px] text-text-muted">대상자가 없습니다.</p>
          ) : (
            <table className="w-full text-[14px]">
              <thead>
                <tr className="h-9 border-b border-line text-left">
                  {['이름', '상태', '입장', '시작', '감독 이벤트', '판단', '제출'].map((h) => (
                    <th key={h} className="px-4 text-[13px] font-semibold text-text-muted">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <ParticipantRow
                    key={p.id}
                    p={p}
                    events={byParticipant.get(p.id) ?? NO_EVENTS}
                    fresh={fresh}
                    recent={risks.get(p.id)?.recent ?? false}
                    pending={risks.get(p.id)?.pending ?? 0}
                    alerting={risks.get(p.id)?.alerting ?? false}
                    lastCam={s.proctoring ? lastCam.get(p.id) : undefined}
                    onOpen={setOpen}
                    onEvidence={setEvidence}
                  />
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      {evidence && (
        <EvidenceClipModal
          sessionId={s.id}
          eventId={evidence.id}
          title={`${d.participants.find((p) => p.id === evidence.participantId)?.name ?? ''} · ${EVENT_LABEL[evidence.type] ?? evidence.type}`}
          detail={evidence.detail}
          startedAt={evidence.startedAt}
          source={evidence.source}
          onClose={() => setEvidence(null)}
        />
      )}
      {opened && (
        <div className="fade-in fixed inset-0 z-40 flex justify-end bg-text/20" onMouseDown={() => setOpen(null)}>
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={`${opened.name} 감독 기록`}
            onMouseDown={(e) => e.stopPropagation()}
            className="flex h-full w-[640px] max-w-full flex-col overflow-auto border-l border-line bg-bg shadow-modal"
          >
            <div className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-panel px-4">
              <span className="text-[16px] font-semibold text-text">{opened.name}</span>
              <StateDot state={stateOf(opened)} />
              <button
                type="button"
                aria-label="닫기"
                onClick={() => setOpen(null)}
                className="ml-auto inline-flex size-8 items-center justify-center rounded-md text-text-muted hover:bg-panel-raised"
              >
                <X size={18} aria-hidden />
              </button>
            </div>
            <div className="p-4">
              <ProctorPanel session={s} p={opened} pollMs={paused ? undefined : 5000} onRestored={reload} />
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}

const NO_EVENTS: ProctorEventView[] = []

/** 실시간 표의 한 줄. 남은 시간이 1초마다 바뀌어도 이 줄의 값이 그대로면 다시 그리지 않는다 (응시자 수백 명) */
const ParticipantRow = memo(function ParticipantRow({
  p,
  events,
  fresh,
  recent,
  pending,
  alerting,
  lastCam,
  onOpen,
  onEvidence,
}: {
  p: ParticipantView
  events: ProctorEventView[]
  fresh: ReadonlySet<number>
  /** 값으로 넘겨 1초마다 새로 계산해도 바뀌지 않으면 줄을 다시 그리지 않는다 */
  recent: boolean
  pending: number
  alerting: boolean
  lastCam: ProctorEventView | undefined
  onOpen: (id: number) => void
  onEvidence: (e: ProctorEventView) => void
}) {
  return (
    <tr onClick={() => onOpen(p.id)} className="h-12 cursor-pointer border-b border-line last:border-0 hover:bg-panel-raised">
      <td className="px-4 font-medium text-text">{p.name}</td>
      <td className="px-4">
        <span className="inline-flex items-center gap-2">
          <StateDot state={stateOf(p)} />
          {p.linkExpired && <span className="rounded-sm bg-alert/10 px-1.5 py-0.5 text-[12px] font-semibold text-alert">링크 만료</span>}
        </span>
      </td>
      <td className="tnum px-4 font-mono text-[13px] text-text-muted">{p.enteredAt ? fmtHm(p.enteredAt) : '—'}</td>
      <td className="tnum px-4 font-mono text-[13px] text-text-muted">{p.startedAt ? fmtHm(p.startedAt) : '—'}</td>
      <td className="px-4">
        <EventDot name={p.name} events={events} freshIds={fresh} onOpenAll={() => onOpen(p.id)} />
      </td>
      <td className="px-4">
        <RiskCell
          recent={recent}
          pending={pending}
          alerting={alerting}
          name={p.name}
          onEvidence={lastCam ? () => onEvidence(lastCam) : undefined}
        />
      </td>
      <td className="tnum px-4 font-mono text-[13px] text-text-muted">{p.submittedAt ? fmtHm(p.submittedAt) : '—'}</td>
    </tr>
  )
})

type SortKey = 'score' | 'name' | 'open'
type ItemCol = { name: string; max: number; color: string; focus?: boolean }

function itemCols(names: string[], taskCount: number): ItemCol[] {
  const known = ITEM_KEYS.filter((k) => names.includes(k[1])).map((k) => ({
    name: k[1] as string,
    max: k[2] * Math.max(1, taskCount),
    color: k[3] as string,
  }))
  const rest = names.filter((n) => !ITEM_KEYS.some((k) => k[1] === n)).map((n) => ({ name: n, max: 0, color: 'var(--color-text-muted)' }))
  return [...known, ...rest]
}

function Results({ s }: { s: SessionSummary }) {
  const nav = useNavigate()
  const [sort, setSort] = useState<SortKey>('score')
  const focusInfo = useSessionComposeOptions().data?.focuses.find((f) => f.key === s.focus)
  const res = useLoad(queryKeys.consoleResults(s.id), () => consoleApi.results(s.id))
  const ev = useLoad(s.proctoring ? queryKeys.consoleEvents(s.id) : null, () => consoleApi.events(s.id))
  const events = ev.data ?? []
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const [rescueOpen, setRescueOpen] = useState(false)
  const [rescuing, setRescuing] = useState(false)
  const [rescueMsg, setRescueMsg] = useState<{ text: string; error: boolean } | null>(null)

  if (res.error) return <ErrorState message={res.error} onRetry={res.reload} />
  if (!res.data) return <Loading text="결과를 불러오는 중" />
  const r = res.data
  const cols = focusFirst(itemCols(Object.keys(r.itemAverages), s.taskIds.length), focusInfo?.competencies)
  const maxOf = (c: ItemCol) => c.max || Math.max(1, ...r.rows.map((x) => x.items?.[c.name] ?? 0))
  const evTotal = (row: ResultRow) => Object.values(row.events).reduce((n, v) => n + (v ?? 0), 0)
  const rows = [...r.rows].sort((a, b) =>
    sort === 'name'
      ? a.name.localeCompare(b.name)
      : sort === 'open'
        ? unreviewedOf(events, b.participantId) - unreviewedOf(events, a.participantId)
        : (b.score ?? -1) - (a.score ?? -1) || a.rank - b.rank,
  )
  // 자동 제출이 포기하고 닫은 응시를 담당자가 다시 채점으로 넘긴다. 채점에는 AI 호출 비용이 든다
  const rescue = () => {
    setRescuing(true)
    consoleApi.rescueSession(s.id).then(
      (out) => {
        setRescuing(false)
        setRescueOpen(false)
        setRescueMsg(
          out.pending === 0
            ? { text: '채점으로 넘길 응시가 없습니다. 모두 이미 채점 단계입니다.', error: false }
            : out.failed === 0
              ? {
                  text: `멈춘 응시 ${out.pending}건을 채점으로 넘겼습니다. 채점에는 1~2분 걸립니다. 잠시 뒤 결과가 갱신됩니다.`,
                  error: false,
                }
              : {
                  text: `멈춘 응시 ${out.pending}건 중 ${out.failed}건은 이번에도 넘기지 못했습니다. 서버 로그를 확인해 주세요.`,
                  error: true,
                },
        )
        res.reload()
      },
      (e: unknown) => {
        setRescuing(false)
        setRescueOpen(false)
        setRescueMsg({ text: `넘기지 못했습니다: ${errText(e)}`, error: true })
      },
    )
  }
  const exportCsv = () => {
    setExporting(true)
    setExportError(null)
    consoleApi.resultsXlsxUrl(s.id).then(
      (url) => {
        const a = document.createElement('a')
        a.href = url
        a.download = `${s.title}_결과.xlsx`
        a.click()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
        setExporting(false)
      },
      (e: unknown) => {
        setExporting(false)
        setExportError(errText(e))
      },
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {ev.error && <ErrorState compact message={`감독 이벤트: ${ev.error}`} onRetry={ev.reload} />}
      {s.proctoring && <RetentionBar sessionId={s.id} />}
      <AiCostCard sessionId={s.id} />
      <SessionStatsOverview r={r} cols={cols} maxOf={maxOf} events={events} />
      <section className="overflow-hidden rounded-xl border border-line bg-panel shadow-sm">
        <header className="flex h-12 items-center gap-3 border-b border-line px-4">
          <span className="label">RESULTS</span>
          <span className="text-[13px] text-text-muted">
            채점 완료 {r.scored} / {r.participants}명
          </span>
          <div className="ml-auto flex items-center gap-1.5 text-[13px] text-text-muted">
            <ArrowDownUp size={14} aria-hidden />
            <Select<SortKey>
              size="sm"
              value={sort}
              onChange={setSort}
              ariaLabel="정렬"
              options={[
                { value: 'score', label: '순위 순' },
                { value: 'name', label: '이름 순' },
                { value: 'open', label: '미확인 이벤트 많은 순' },
              ]}
            />
          </div>
          {s.phase === 'ENDED' && (
            <Button size="sm" variant="ghost" onClick={() => setRescueOpen(true)} disabled={rescuing}>
              {rescuing ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <RotateCw size={14} aria-hidden />} 멈춘 응시 다시
              넘기기
            </Button>
          )}
          <Button size="sm" onClick={exportCsv} disabled={exporting}>
            {exporting ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <Download size={14} aria-hidden />} 결과 내보내기
          </Button>
        </header>
        {exportError && <ErrorState compact className="m-3" message={exportError} />}
        {rescueMsg &&
          (rescueMsg.error ? (
            <ErrorState compact className="m-3" message={rescueMsg.text} />
          ) : (
            <p role="status" className="m-3 rounded-md bg-signal/10 px-3 py-2 text-[13px] text-signal">
              {rescueMsg.text}
            </p>
          ))}
        {rescueOpen && (
          <ConfirmModal
            title="멈춘 응시 다시 넘기기"
            confirm="채점으로 넘기기"
            disabled={rescuing}
            onConfirm={rescue}
            onClose={() => setRescueOpen(false)}
            body={
              <p className="text-[14px] leading-6 text-text-muted">
                시간이 끝났는데 채점 단계로 가지 못한 응시를 다시 채점으로 넘깁니다. 후속 질문에 답하지 못한 응시는 빈 답으로 마무리됩니다.
                <br />
                채점에는 AI 호출 비용이 듭니다. 이미 채점 중이거나 끝난 응시는 건드리지 않습니다.
              </p>
            }
          />
        )}
        {rows.length === 0 ? (
          <p className="py-16 text-center text-[14px] text-text-muted">대상자가 없습니다.</p>
        ) : (
          <table className="w-full text-[14px]">
            <thead>
              <tr className="h-9 border-b border-line text-left">
                {['순위', '이름', '상태', '총점', '역량', '감독 이벤트', '부정 의심', ''].map((h, i) => (
                  <th key={i} className="px-4 text-[13px] font-semibold text-text-muted">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const done = p.score != null
                // 제출하지 않은 응시자도 감독 이벤트(증거 구간)가 있으면 열어서 확정/기각할 수 있다
                const canOpen = p.state === 'SUBMITTED' || done || evTotal(p) > 0 || unreviewedOf(events, p.participantId) > 0
                const total = evTotal(p)
                const open = unreviewedOf(events, p.participantId)
                const sus = suspectsOf(events, p.participantId)
                return (
                  <tr
                    key={p.participantId}
                    onClick={() => canOpen && nav(`/console/sessions/${s.id}/attempts/${p.participantId}`)}
                    className={cx(
                      'h-14 border-b border-line last:border-0',
                      canOpen ? 'cursor-pointer hover:bg-panel-raised' : 'text-text-faint',
                    )}
                  >
                    <td className="w-16 px-4">
                      {done && p.rank > 0 ? (
                        <span
                          className={cx(
                            'tnum inline-flex size-8 items-center justify-center rounded-full font-mono text-[14px] font-semibold',
                            p.rank === 1
                              ? 'bg-brand-gradient text-on-accent shadow-[0_6px_16px_-6px_rgb(108_71_255/0.6)]'
                              : 'bg-panel-raised text-text',
                          )}
                        >
                          {p.rank}
                        </span>
                      ) : (
                        <span className="text-text-faint">—</span>
                      )}
                    </td>
                    <td className="px-4">
                      <p className="font-medium text-text">{p.name}</p>
                      <p className="font-mono text-[12px] text-text-muted">{p.email}</p>
                    </td>
                    <td className="px-4 text-[13px]">{done ? '채점 완료' : p.state === 'SUBMITTED' ? '채점 중' : PSTATE_LABEL[p.state]}</td>
                    <td className="px-4">
                      {done ? (
                        <span className="inline-flex items-center gap-1">
                          <ScoreChip score={p.score!} />
                          {p.maxScore != null && p.maxScore !== 100 && (
                            <span className="tnum font-mono text-[12px] text-text-muted">/ {p.maxScore}</span>
                          )}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4">
                      {p.items ? (
                        <span
                          className="flex items-end gap-1"
                          role="img"
                          aria-label={cols.map((c) => `${c.name} ${p.items![c.name] ?? 0}/${maxOf(c)}`).join(', ')}
                        >
                          {cols.map((c) => (
                            <span
                              key={c.name}
                              title={`${c.name} ${p.items![c.name] ?? 0} / ${maxOf(c)}`}
                              className="flex h-7 w-6 items-end overflow-hidden rounded-[3px] bg-panel-raised"
                            >
                              <span
                                className="w-full"
                                style={{ height: `${Math.min(100, ((p.items![c.name] ?? 0) / maxOf(c)) * 100)}%`, background: c.color }}
                              />
                            </span>
                          ))}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="tnum px-4 font-mono text-[13px]">
                      {total === 0 ? (
                        <span className="text-text-faint">0</span>
                      ) : (
                        <span className={open ? 'font-semibold text-caution' : 'text-text-muted'}>
                          미확인 {open} / {total}
                        </span>
                      )}
                    </td>
                    <td className="tnum px-4 font-mono text-[13px]">
                      {sus ? <span className="font-semibold text-alert">{sus}</span> : <span className="text-text-faint">0</span>}
                    </td>
                    <td className="w-24 px-4 text-right">
                      {canOpen && <span className="text-[13px] font-semibold text-brand">리포트</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
