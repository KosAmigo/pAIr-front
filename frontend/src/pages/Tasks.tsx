import { useMemo, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { Award, ArrowUp, Clock, Loader2, MessageSquareWarning, Search, Sparkles, X } from 'lucide-react'
import { TRACK_ICON, TRACK_TONE } from '../components/domainIcons'
import { PillTabs, SelectedPill } from './console/ConsoleHero'
import { PillCount, PillToggleGroup } from '../components/PillCount'
import { Pagination } from '../components/Pagination'
import { SelfShell } from '../components/SelfShell'
import { ErrorState } from '../components/ErrorState'
import { cx } from '../components/cx'
import { GlowBorder, Magnetic, StageSection } from '../components/fx'
import { resumeByTask } from '../lib/attempts'
import type { Task, TaskSummary } from '../api'
import { taskIssuesApi, type TaskIssueCategory } from '../api'
import { attemptsQuery, tasksQuery } from '../data/userQueries'
import { errorMessage } from '../data/queryKeys'
import { StartBlockedModal } from '../components/StartBlockedModal'
import { LanguagePickerModal } from '../components/LanguagePickerModal'
import { ResumeChoiceModal } from '../components/ResumeChoiceModal'
import { TierIcon } from '../components/TierIcon'
import { TIERS } from '../data/ranking'
import { taskCardLabel, taskTierTip } from '../data/taskCard'
import { resumeOf } from '../lib/taskLanguages'
import { useStartAttempt } from '../exam/hooks/useStartAttempt'
import { TierCard } from '../components/TierCard'
import { TaskStarBadge } from '../components/TaskStarBadge'
import { OriginBadge } from '../components/OriginBadge'
import { LIVE_ORIGIN_LABEL, LIVE_ORIGIN_TIP, isLiveOrigin } from '../data/taskOrigin'
import { competencyColor, topCompetencyNames } from '../data/composeSlots'
import { recommendationsQuery } from '../data/recommendations'
import {
  DEFAULT_TRACK,
  TIME_STEPS,
  TRACK_TABS,
  TRACK_TAB_LABEL,
  allTimes,
  hasLiveOrigin,
  hideFoldedVariants,
  isTrackTab,
  toggleTime,
  viewTasks,
  type TimeStep,
  type TrackTab,
} from '../data/selfTaskList'
import {
  DEFAULT_DIR,
  DEFAULT_SORT,
  DIR_LABEL,
  SORT_KEYS,
  SORT_LABEL,
  isSortDir,
  isSortKey,
  nextSort,
  sortTasks,
  type SortDir,
  type SortKey,
} from '../data/selfTaskSort'

/** 마지막에 고른 직군(주소에 직군이 없을 때 쓴다) */
const TRACK_STORAGE_KEY = 'pair.self-tasks.track'
type ViewState = { track: TrackTab; sort: SortKey; dir: SortDir }
/** 주소에서 직군, 정렬, 방향을 읽는다. 없거나 잘못된 값은 기본값(직군은 마지막에 고른 것, 정렬은 티어순과 그 기본 방향) */
const readView = (p: URLSearchParams): ViewState => {
  const track = p.get('track')
  const sort = p.get('sort')
  const dir = p.get('dir')
  const s = isSortKey(sort) ? sort : DEFAULT_SORT
  return { track: isTrackTab(track) ? track : savedTrack(), sort: s, dir: isSortDir(dir) ? dir : DEFAULT_DIR[s] }
}
const savedTrack = (): TrackTab => {
  try {
    const v = localStorage.getItem(TRACK_STORAGE_KEY)
    return isTrackTab(v) ? v : DEFAULT_TRACK
  } catch {
    return DEFAULT_TRACK
  }
}

// 아래: 과제 목록. 목록은 GET /api/tasks, 제목 아래 설명은 GET /api/tasks/{id} 로 받는다(검색에만 쓴다). 마감(CLOSED) 과제는 보이되 시작할 수 없다.

/** 한 쪽 개수: 격자가 1, 2, 4, 5열일 때 마지막 줄 말고는 꽉 차는 20 */
const PAGE_SIZE = 20

/** 목록의 한 줄(상태)과 과제 정의(설명)를 합친 데이터 */
type Row = Task &
  Pick<
    TaskSummary,
    'status' | 'people' | 'averageScore' | 'averageStars' | 'starCount' | 'variants' | 'origin' | 'competencies' | 'tier' | 'ratedCount'
  >
const isOpen = (t: Row) => t.status === 'OPEN'
const hasLanguages = (t: Row) => (t.variants?.length ?? 0) > 1
// 언어를 골라야 하는 과제는 새 탭으로 열면 과제 목록으로 보낸다 (바로 시작하면 언어를 못 고른다)
const startUrl = (t: Row) => (hasLanguages(t) ? '/tasks' : `/exam/new?task=${encodeURIComponent(t.id)}`)
/** 도전 링크를 누르면 화면을 넘기기 전에 응시를 만든다(크레딧이 모자라면 그 자리에 창). href 는 새 탭 열기용으로 둔다 */
type OnStart = (taskId: string) => (e: MouseEvent) => void
const resumeUrl = (attemptId: string) => `/exam/${encodeURIComponent(attemptId)}`
const trackName = (t: Row) => (t.type === 'biz' ? '비개발' : '개발')
const TrackIcon = ({ t, ...rest }: { t: Row; size: number; strokeWidth?: number; className?: string }) =>
  t.type === 'biz' ? <TRACK_ICON.BIZ {...rest} aria-hidden /> : <TRACK_ICON.DEV {...rest} aria-hidden />

/**
 * 과제 평균 점수(사람마다 첫 응시). 카드는 좁아 정수 점수 한 줄, 추천 영역(large)은 소수 한 자리 점수와 응시자 수를 크게 보인다.
 * 서버가 안 주면 그리지 않는다.
 */
function TaskAverage({ t, large }: { t: Pick<Row, 'people' | 'averageScore'>; large?: boolean }) {
  if (t.people == null) return null
  if (t.people === 0 || t.averageScore == null) {
    // 카드 아랫줄 격자에서는 평균 칸부터 응시자 칸까지 두 칸을 차지해 시작 위치가 평균 칸과 같다
    return <span className={large ? 'text-[14px] text-stage-muted' : 'col-span-2 min-w-0 truncate text-text-faint'}>아직 응시자 없음</span>
  }
  const score = t.averageScore.toFixed(1)
  const label = `평균 ${score}점, ${t.people}명 응시`
  if (!large) {
    // 아랫줄 격자 칸에 바로 들어가도록 래퍼를 없앤다(contents). 평균 칸은 세 자리 점수, 응시자 칸은 남는 폭이며 왼쪽 정렬이라 자리수와 상관없이 시작 위치가 같다
    return (
      <span className="contents" role="img" aria-label={label}>
        <span className="whitespace-nowrap">
          평균 <b className="tnum font-bold text-text">{Math.round(t.averageScore)}</b>점
        </span>
        <span className="tnum min-w-0 truncate text-text-faint">{t.people.toLocaleString('ko-KR')}명</span>
      </span>
    )
  }
  return (
    // 아래 줄은 40px 버튼 때문에 글자 위로 10px 이 비므로, 그만큼 내려야 위아래 여백이 같아 보인다
    <div className="flex items-center gap-8 pt-2.5" role="img" aria-label={label}>
      {[
        ['평균 점수', score, '점'],
        ['응시자', t.people.toLocaleString('ko-KR'), '명'],
      ].map(([name, value, unit]) => (
        <div key={name} className="flex flex-col gap-1">
          <span className="text-[13px] font-semibold text-stage-muted">{name}</span>
          <span className="text-stage-text">
            <b className="tnum text-[28px] leading-8 font-extrabold">{value}</b>
            <span className="ml-0.5 text-[14px]">{unit}</span>
          </span>
        </div>
      ))}
    </div>
  )
}

/** 맨 위 한 줄 추천: 지금 보이는 과제 중 추천 1순위(없으면 첫 공개 과제) */
function Featured({ t, onStart, starting }: { t: Row; onStart: OnStart; starting: boolean }) {
  return (
    <StageSection aria-label="추천 과제" className="h-full xl:only:col-span-2">
      <div className="flex h-full items-center gap-6 p-6">
        <div className="flex h-full min-w-0 flex-1 flex-col justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 font-mono text-[12px] font-semibold tracking-[0.12em] text-stage-brand">
                <Sparkles size={14} aria-hidden /> RECOMMENDED
              </span>
              <TaskMinutes minutes={t.minutes} className="text-stage-muted" />
            </div>
            <h2 className="flex min-w-0 items-center gap-2 text-[22px] leading-8 font-extrabold tracking-[-0.02em] text-stage-text">
              <span className="truncate">{t.title}</span>
              {isLiveOrigin(t) && <OriginBadge />}
            </h2>
          </div>
          <TaskAverage t={t} large />
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <TierBadge testId="featured-tier" tier={t.tier ?? null} size={28} className="text-[14px] text-stage-text" />
            <div className="flex shrink-0 items-center gap-3 whitespace-nowrap">
              <Magnetic>
                <Link
                  to={startUrl(t)}
                  onClick={onStart(t.id)}
                  aria-busy={starting}
                  className="btn-shimmer bg-brand-gradient inline-flex h-10 items-center gap-2 rounded-full px-5 text-[15px] font-semibold text-on-accent shadow-[0_8px_24px_-8px_rgb(108_71_255/0.7)]"
                >
                  지금 도전하기 {starting && <Loader2 size={16} className="animate-spin" aria-hidden />}
                </Link>
              </Magnetic>
            </div>
          </div>
        </div>
        {/* 오른쪽 전용 영역: 가운데 아이콘 주위를 점 두 개가 도는 장식. 크기가 고정이라 상태가 바뀌어도 흔들리지 않고, 좁은 화면에서는 숨김. 모션 줄이기 설정이면 멈춘다 */}
        <div className="pointer-events-none relative hidden size-[200px] shrink-0 md:block" aria-hidden>
          <div className="quest-ring absolute inset-0 rounded-full border border-dashed border-stage-line-strong" />
          <div className="quest-ring-rev absolute inset-6 rounded-full border border-stage-line" />
          <div className="absolute inset-12 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--color-stage-brand)_45%,transparent),transparent_70%)] blur-xl" />
          <GlowBorder className="absolute inset-[64px] rounded-[20px]">
            <div
              className="flex size-full items-center justify-center rounded-[20px] bg-stage-panel"
              role="img"
              aria-label={`${trackName(t)} 과제`}
            >
              <TrackIcon t={t} size={34} strokeWidth={1.5} className={TRACK_TONE[t.type === 'biz' ? 'BIZ' : 'DEV'].text} />
            </div>
          </GlowBorder>
          {['var(--color-stage-brand)', 'var(--color-stage-blue)'].map((c, i) => (
            <span
              key={c}
              className="quest-orbit absolute top-1/2 left-1/2 size-3 rounded-full"
              style={{ '--orbit-r': '100px', background: c, boxShadow: `0 0 12px ${c}`, animationDelay: `${-i * 9}s` } as CSSProperties}
            />
          ))}
        </div>
      </div>
    </StageSection>
  )
}

const ISSUE_CATEGORIES: { value: TaskIssueCategory; label: string }[] = [
  { value: 'QUESTION_ERROR', label: '문제 오류' },
  { value: 'ANSWER_EXPLANATION', label: '정답·해설 오류' },
  { value: 'DESCRIPTION_GAP', label: '조건·설명 부족' },
  { value: 'DIFFICULTY', label: '난이도 의견' },
  { value: 'OTHER', label: '기타' },
]

function TaskIssueForm({ task, onClose }: { task: Row; onClose: () => void }) {
  const [category, setCategory] = useState<TaskIssueCategory>(ISSUE_CATEGORIES[0].value)
  const [questionNumber, setQuestionNumber] = useState('')
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      await taskIssuesApi.submit({ taskId: task.id, category, questionNumber: questionNumber.trim() || null, message: message.trim() })
      setSent(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : '건의를 보내지 못했습니다.')
    } finally {
      setSubmitting(false)
    }
  }
  // 카드(li) 안에 그리면 카드의 hover·active 이동·축소가 fixed 의 기준이 되어 창이 카드 안으로 접힌다
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="issue-title"
        className="w-full max-w-lg rounded-2xl border border-line bg-panel p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="label">TASK FEEDBACK</p>
            <h2 id="issue-title" className="mt-1 text-xl font-bold">
              문제 건의하기
            </h2>
            <p className="mt-1 text-sm text-text-muted">{task.title}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="닫기" className="rounded-md p-2 text-text-muted hover:bg-panel-raised">
            <X size={18} />
          </button>
        </div>
        {sent ? (
          <div className="py-10 text-center">
            <p className="text-lg font-semibold">건의를 접수했어요</p>
            <p className="mt-2 text-sm text-text-muted">보내주신 의견은 과제 개선에 참고할게요.</p>
            <button type="button" onClick={onClose} className="mt-6 rounded-md bg-brand-gradient px-5 py-2.5 font-semibold text-on-accent">
              확인
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              카테고리
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskIssueCategory)}
                className="h-11 rounded-md border border-line-strong bg-panel px-3 text-text"
              >
                {ISSUE_CATEGORIES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              문항 번호 <span className="text-xs font-normal text-text-muted">선택 항목</span>
              <input
                value={questionNumber}
                onChange={(e) => setQuestionNumber(e.target.value)}
                placeholder="예: 2번"
                className="h-11 rounded-md border border-line-strong bg-panel px-3 text-text"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              건의 내용
              <textarea
                required
                minLength={5}
                maxLength={2000}
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="어떤 점을 개선하면 좋을지 적어 주세요."
                className="resize-y rounded-md border border-line-strong bg-panel p-3 text-text"
              />
              <span className="text-right text-xs font-normal text-text-muted">{message.length}/2000</span>
            </label>
            {error && (
              <p role="alert" className="text-sm text-alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={message.trim().length < 5 || submitting}
              className="h-11 rounded-md bg-brand-gradient font-semibold text-on-accent disabled:opacity-40"
            >
              {submitting ? '보내는 중…' : '건의 보내기'}
            </button>
          </form>
        )}
      </section>
    </div>,
    document.body,
  )
}

/** 시간: 작은 시계 아이콘과 "20분". 콘솔 LevelMinutes(난이도 없는 모양)와 같은 글자, 모든 시간이 같은 색 */
function TaskMinutes({ minutes, className }: { minutes: number; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1 text-[13px] font-semibold whitespace-nowrap text-text-muted', className)}>
      <Clock size={13} aria-hidden />
      <span>
        <span className="tnum font-mono">{minutes}</span>분
      </span>
    </span>
  )
}

/** 과제 티어 보석과 이름("골드", 배치 전은 "배치 중"). 과제 티어이며 사람 티어 통계와 무관하다 */
function TierBadge({
  tier,
  size = 20,
  testId,
  onClick,
  className,
}: {
  tier: Row['tier']
  size?: number
  testId?: string
  onClick?: (e: MouseEvent) => void
  className?: string
}) {
  const label = tier ? TIERS[tier].label : null
  return (
    <span
      data-testid={testId}
      title={taskTierTip(label)}
      onClick={onClick}
      className={cx(
        'pointer-events-auto relative inline-flex shrink-0 items-center gap-1 text-[12px] font-bold whitespace-nowrap',
        className ?? 'text-text',
      )}
    >
      <TierIcon tier={tier ?? null} size={size} decorative />
      {label ?? '배치 중'}
    </span>
  )
}

/**
 * 과제 카드(격자): 카드 전체가 도전 링크다(아래 덮는 링크, stretched link).
 * 첫 줄 직군 타일(왼쪽)과 제목, 둘째 줄 핵심 역량 칩과 오른쪽 끝 시간, 아랫줄 티어 보석과 이름, 평균 점수, 별점, 건의 버튼. 높이는 항상 같다.
 * 글자 위는 클릭을 링크로 넘기고(pointer-events-none), 티어와 별점, 건의 버튼만 링크 위에 얹는다(건의는 도전하지 않는다).
 */
function TaskRow({ t, resumeId, onStart }: { t: Row; resumeId?: string; onStart: OnStart }) {
  const [reporting, setReporting] = useState(false)
  const open = isOpen(t)
  const tone = TRACK_TONE[t.type === 'biz' ? 'BIZ' : 'DEV']
  const skills = topCompetencyNames(t.competencies, 2)
  const tierLabel = t.tier ? TIERS[t.tier].label : null
  // 마감 과제는 새로 못 푼다. 풀던 응시가 있으면 그것만 이어서 풀 수 있다
  const href = open ? startUrl(t) : resumeId ? resumeUrl(resumeId) : null
  return (
    <li
      className={cx(
        'relative flex flex-col gap-2 rounded-xl border border-line bg-panel p-3 shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition-[transform,border-color,box-shadow] duration-150 ease-out',
        href
          ? 'hover:border-brand/50 hover:shadow-[0_8px_20px_-10px_rgb(108_71_255/0.35)] active:scale-[0.985] motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none'
          : 'opacity-60',
      )}
    >
      {href && (
        <Link
          to={href}
          onClick={open ? onStart(t.id) : undefined}
          aria-label={taskCardLabel({ title: t.title, track: trackName(t), minutes: t.minutes, tierLabel })}
          className="absolute inset-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        />
      )}
      {/* 첫 줄: 왼쪽 직군 타일(제목 두 줄 높이, 첫 줄 위에 맞춤), 나머지 폭 전부가 제목(두 줄까지, 줄 수와 상관없이 높이 고정) */}
      <div data-testid="card-title-row" className="pointer-events-none flex items-start gap-2.5">
        <span
          data-testid="card-track-tile"
          className={cx('inline-flex size-11 shrink-0 items-center justify-center rounded-xl', tone.tile)}
        >
          <TrackIcon t={t} size={22} strokeWidth={2} />
        </span>
        <h3 className="min-h-[44px] min-w-0 flex-1 text-[16px] leading-[22px] font-extrabold tracking-[-0.01em] break-keep text-text [text-wrap:pretty]">
          <span className="line-clamp-2" title={t.title}>
            {t.title}
          </span>
          {isLiveOrigin(t) && <OriginBadge className="mt-1" />}
        </h3>
      </div>
      {/* 둘째 줄: 핵심 역량 칩(길면 잘림), 오른쪽 끝에 시간(칩 수와 상관없이 위치 고정, 밀리거나 줄바꿈 없음). 칩이 없어도 자리를 비워 카드 높이가 같다 */}
      <div data-testid="card-skills-row" className="pointer-events-none flex min-h-6 min-w-0 items-center gap-2">
        <div
          role={skills.length > 0 ? 'list' : undefined}
          aria-label={skills.length > 0 ? '핵심 역량' : undefined}
          aria-hidden={skills.length === 0 || undefined}
          className="flex min-w-0 flex-1 items-center gap-1.5"
        >
          {skills.map((s) => {
            const color = competencyColor(s)
            return (
              <span
                key={s}
                role="listitem"
                title={s}
                className={cx(
                  'inline-flex h-6 min-w-0 items-center rounded-full px-2.5 text-[12px] leading-none font-bold',
                  !color && 'bg-panel-raised text-text-muted',
                )}
                style={color ? { color, background: `color-mix(in srgb, ${color} 12%, transparent)` } : undefined}
              >
                <span className="truncate">{s}</span>
              </span>
            )
          })}
        </div>
        {!open && <span className="shrink-0 text-[12px] font-semibold text-text-muted">마감</span>}
        <TaskMinutes minutes={t.minutes} className="shrink-0" />
      </div>
      {/* 아랫줄(바닥 고정): 과제 티어 보석과 이름, 평균 점수, 오른쪽 끝에 별점과 건의 버튼 */}
      {/* 칸 고정: 티어 칸(가장 긴 "다이아몬드" 기준), 평균 칸(세 자리 점수 기준), 응시자 칸(남는 폭, 마감 표시는 윗줄 시간 옆), 별점 칸 36px(별점이 없어도 자리 유지), 건의 칸 28px(버튼 32px는 오른쪽 여백으로 4px 나옴) */}
      <div
        data-testid="card-bottom"
        className="pointer-events-none mt-auto grid grid-cols-[88px_58px_minmax(0,1fr)_36px_28px] items-center gap-x-1 text-[12px] leading-4 font-medium text-text-muted"
      >
        <TierBadge testId="task-tier" tier={t.tier ?? null} onClick={open ? onStart(t.id) : undefined} className="w-[88px] text-text" />
        <TaskAverage t={t} />
        <div data-testid="card-star-slot" className="pointer-events-auto relative col-start-4 -my-1 flex h-8 w-9 items-center">
          <TaskStarBadge t={t} />
        </div>
        <button
          type="button"
          onClick={() => setReporting(true)}
          className="pointer-events-auto relative col-start-5 -my-1 -mr-1 inline-flex size-8 shrink-0 items-center justify-center justify-self-end rounded-full text-text-faint transition-colors hover:bg-panel-raised hover:text-brand active:scale-95"
          aria-label={`${t.title} 문제 건의하기`}
          title="문제 건의하기"
        >
          <MessageSquareWarning size={15} aria-hidden />
        </button>
      </div>
      {reporting && <TaskIssueForm task={t} onClose={() => setReporting(false)} />}
    </li>
  )
}

function TrackTabs({
  value,
  counts,
  onChange,
}: {
  value: TrackTab
  counts: Record<TrackTab, number> | null
  onChange: (v: TrackTab) => void
}) {
  // 콘솔 과제 탭과 같은 PillTabs. 개수 칸은 폭이 고정이라 숫자 자리수가 바뀌어도 탭이 움직이지 않는다
  // 휴대폰 폭에서만 가로로 민다. overflow 는 그림자를 자르므로 안쪽 여백(px, py)을 주고 같은 크기의 음수 여백으로 상쇄한다.
  // 넓은 화면에서는 overflow 자체를 켜지 않아 아무것도 잘리지 않는다
  return (
    <div className="max-sm:-mx-4 max-sm:-my-6 max-sm:overflow-x-auto max-sm:px-4 max-sm:py-6 max-sm:[scrollbar-width:none] max-sm:[&::-webkit-scrollbar]:hidden">
      <PillTabs<TrackTab>
        id="self-track"
        label="직군"
        value={value}
        onChange={onChange}
        tabs={TRACK_TABS.map((tab) => ({
          value: tab,
          label: (
            <>
              {TRACK_TAB_LABEL[tab]}
              <PillCount value={counts?.[tab] ?? 0} className={counts ? undefined : 'invisible'} />
            </>
          ),
        }))}
      />
    </div>
  )
}

/**
 * 정렬 묶음: 직군 탭과 같은 glass 알약. 하나만 켜지고, 켜진 버튼을 다시 누르면 방향이 바뀐다(화살표가 방향).
 * 버튼 폭은 화살표 칸을 늘 비워 두므로 켜고 꺼도, 방향이 바뀌어도 아무것도 움직이지 않는다.
 */
function SortChips({ sort, dir, onPress }: { sort: SortKey; dir: SortDir; onPress: (k: SortKey) => void }) {
  const reduce = useReducedMotion()
  return (
    <div role="group" aria-label="정렬" className="glass isolate flex w-fit max-w-full items-center gap-1 rounded-full p-1.5">
      {SORT_KEYS.map((k) => {
        const on = k === sort
        return (
          <button
            key={k}
            type="button"
            data-testid={`sort-${k}`}
            aria-pressed={on}
            aria-label={on ? `${SORT_LABEL[k]}, ${DIR_LABEL[dir]}` : SORT_LABEL[k]}
            onClick={() => onPress(k)}
            className={cx(
              'relative inline-flex h-10 w-[94px] shrink-0 items-center justify-center gap-1 rounded-full text-[15px] font-semibold whitespace-nowrap transition-colors max-[400px]:w-[88px]',
              on ? 'text-on-accent' : 'text-text-muted hover:text-text',
            )}
          >
            {on && <SelectedPill id="self-sort" value={sort} />}
            <span className="relative z-10" aria-hidden={on || undefined}>
              {SORT_LABEL[k]}
            </span>
            <span className="relative z-10 inline-flex size-4 shrink-0 items-center justify-center" aria-hidden>
              {on && (
                <motion.span
                  initial={false}
                  animate={{ rotate: dir === 'asc' ? 0 : 180 }}
                  transition={reduce ? { duration: 0 } : { duration: 0.18, ease: 'easeOut' }}
                  className="inline-flex"
                  data-testid="sort-arrow"
                  data-dir={dir}
                >
                  <ArrowUp size={14} strokeWidth={2.5} />
                </motion.span>
              )}
            </span>
          </button>
        )
      })}
      <span className="sr-only" role="status" aria-live="polite">
        {`${SORT_LABEL[sort]} ${DIR_LABEL[dir]}`}
      </span>
    </div>
  )
}

function TimeChips({ selected, onToggle }: { selected: ReadonlySet<TimeStep>; onToggle: (m: TimeStep) => void }) {
  return (
    <PillToggleGroup<TimeStep>
      label="시간"
      icon={<Clock size={15} aria-hidden />}
      items={TIME_STEPS.map((m) => ({ value: m, label: `${m}분` }))}
      isOn={(m) => selected.has(m)}
      onToggle={onToggle}
    />
  )
}

/** 기출 과제만 모아 보는 칩. 켜고 꺼도 글자와 폭이 그대로다 */
function OriginChip({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      data-testid="origin-chip"
      aria-pressed={on}
      onClick={onToggle}
      title={LIVE_ORIGIN_TIP}
      className={cx(
        'inline-flex h-8 w-[88px] items-center justify-center gap-1 rounded-full border text-[14px] font-semibold transition-colors',
        on ? 'border-brand/50 bg-brand-dim text-brand' : 'border-line text-text-faint hover:text-text-muted',
      )}
    >
      <Award size={13} aria-hidden /> {LIVE_ORIGIN_LABEL}
    </button>
  )
}

function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="relative w-full">
      <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-faint" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="과제 검색"
        placeholder="제목이나 설명으로 찾기"
        className="h-10 w-full rounded-full border border-line-strong bg-panel pr-9 pl-9 text-[14px] text-text placeholder:text-text-faint [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="검색어 지우기"
          className="absolute top-1/2 right-2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-text-faint hover:text-text"
        >
          <X size={14} aria-hidden />
        </button>
      )}
    </div>
  )
}

export default function Tasks() {
  // 직군, 정렬, 방향은 주소(?track=dev&sort=tier&dir=asc)에 담아 새로고침과 뒤로 가기에서 유지한다. 주소에 직군이 없으면 마지막에 고른 직군
  const [params, setParams] = useSearchParams()
  const { track: tab, sort, dir } = readView(params)
  // 바꿀 때는 렌더 때 값이 아니라 그 순간의 주소를 기준으로 계산한다(빠르게 연달아 눌러도 앞의 선택이 되돌아가지 않는다)
  const updateView = (change: (cur: ViewState) => ViewState) => {
    setParams(
      () => {
        // 라우터가 넘겨 주는 값은 마지막으로 그린 화면의 것이라, 연달아 누르면 한 박자 늦다. 브라우저 주소를 직접 읽는다
        const cur = new URLSearchParams(window.location.search)
        const next = change(readView(cur))
        const q2 = new URLSearchParams(cur)
        q2.set('track', next.track)
        q2.set('sort', next.sort)
        q2.set('dir', next.dir)
        return q2
      },
      { preventScrollReset: true },
    )
  }
  const setTab = (v: TrackTab) => {
    try {
      localStorage.setItem(TRACK_STORAGE_KEY, v)
    } catch {
      // 저장소를 못 써도 직군은 바뀐다
    }
    updateView((cur) => ({ ...cur, track: v }))
  }
  const pressSort = (k: SortKey) =>
    updateView((cur) => {
      const next = nextSort({ key: cur.sort, dir: cur.dir }, k)
      return { track: cur.track, sort: next.key, dir: next.dir }
    })
  const [times, setTimes] = useState<ReadonlySet<TimeStep>>(allTimes)
  const [q, setQ] = useState('')
  const tasksQ = useQuery(tasksQuery)
  // 응시 기록을 못 읽어도 과제 목록은 보여 준다 (이어서 풀기만 빠진다)
  const attemptsQ = useQuery(attemptsQuery(true))
  const all: Row[] | null = useMemo(() => (tasksQ.data ? hideFoldedVariants(tasksQ.data) : null), [tasksQ.data])
  const error = tasksQ.error ? errorMessage(tasksQ.error) : null
  const resume = useMemo(() => (attemptsQ.data ? resumeByTask(attemptsQ.data) : new Map<string, string>()), [attemptsQ.data])
  const retry = () => void Promise.all([tasksQ.refetch(), attemptsQ.refetch()])
  const [originOnly, setOriginOnly] = useState(false)
  const anyOrigin = useMemo(() => (all ? hasLiveOrigin(all) : false), [all])
  const liveOrigin = originOnly && anyOrigin
  const view = useMemo(() => (all ? viewTasks(all, { tab, q, times, liveOrigin }) : null), [all, tab, q, times, liveOrigin])
  // 추천은 정렬과 상관없이 고르므로 정렬 전 목록을 따로 둔다
  const unsorted = useMemo(() => view?.rows ?? [], [view])
  const tasks = useMemo(() => sortTasks(unsorted, sort, dir), [unsorted, sort, dir])
  // 직군, 정렬, 방향, 시간, 기출, 검색어가 바뀌면 1쪽으로 돌아간다(조건 키가 다르면 저장된 쪽을 쓰지 않는다)
  const filterKey = `${tab}|${sort}|${dir}|${[...times].sort().join(',')}|${liveOrigin}|${q}`
  const [pageAt, setPageAt] = useState({ key: filterKey, page: 0 })
  // 조건이 바뀐 그 렌더에서 바로 1쪽으로(나중에 같은 조건으로 돌아와도 옛 쪽이 남지 않는다)
  if (pageAt.key !== filterKey) setPageAt({ key: filterKey, page: 0 })
  const totalPages = Math.max(1, Math.ceil(tasks.length / PAGE_SIZE))
  const safePage = Math.min(pageAt.key === filterKey ? pageAt.page : 0, totalPages - 1)
  const pageTasks = useMemo(() => tasks.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE), [tasks, safePage])
  const listTop = useRef<HTMLElement>(null)
  const goPage = (p: number) => {
    setPageAt({ key: filterKey, page: p })
    listTop.current?.scrollIntoView({ block: 'start' })
  }
  // 맨 위 추천은 MMR 추천 1순위(지금 보이는 과제 안에서). 추천을 못 받으면 첫 공개 과제. 검색 중에는 감춘다
  const recommended = useQuery(recommendationsQuery).data ?? []
  const featured = view?.searching
    ? undefined
    : (recommended.map((r) => unsorted.find((t) => t.id === r.taskId && isOpen(t))).find((t) => t != null) ?? unsorted.find(isOpen))
  const { start, startNow, startingId, blocked, close } = useStartAttempt()
  const navigate = useNavigate()
  const [picking, setPicking] = useState<Row | null>(null)
  const [resuming, setResuming] = useState<{ task: Row; attemptId: string } | null>(null)
  /** 새로 시작: 언어를 골라야 하면 선택 창, 아니면 바로 */
  const begin = (t: Row, e?: MouseEvent) => {
    if (hasLanguages(t)) {
      e?.preventDefault()
      setPicking(t)
    } else if (e) {
      start(t.id)(e)
    } else {
      startNow(t.id)
    }
  }
  const onStart: OnStart = (taskId) => (e) => {
    const t = all?.find((x) => x.id === taskId)
    if (!t) return start(taskId)(e)
    const newTab = e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0
    const attemptId = resumeOf(resume, t)
    // 풀던 응시가 있으면 먼저 이어서 풀지 새로 풀지 묻는다 (새 탭 열기는 링크 그대로)
    if (attemptId && !newTab) {
      e.preventDefault()
      setResuming({ task: t, attemptId })
      return
    }
    begin(t, e)
  }
  return (
    <SelfShell>
      <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-6 md:px-8">
        {/* 맨 위: 추천과 내 티어. 검색 중에는 함께 감춘다. 넓은 화면에서 6:4 한 줄, 좁으면 위아래 */}
        {!error && featured && (
          <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
            <Featured
              t={featured}
              onStart={onStart}
              starting={startingId != null && (startingId === featured.id || !!featured.variants?.some((v) => v.id === startingId))}
            />
            <TierCard />
          </div>
        )}

        {/* 그 아래, 목록 바로 위: 왼쪽 조건 묶음(직군 탭, 시간, 정렬), 오른쪽 끝 검색(고정 폭).
            중간 폭에서는 조건 묶음만 안에서 줄바꿈되고 검색은 오른쪽 위에 남는다. 좁은 화면(sm 미만)은 검색이 맨 위 전체 폭(CSS order, DOM은 넓은 화면 순서) */}
        <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
          <div
            data-testid="toolbar-filters"
            className="flex min-w-0 flex-1 basis-0 flex-wrap items-center gap-x-6 gap-y-3 max-sm:basis-full"
          >
            <TrackTabs value={tab} counts={view?.counts ?? null} onChange={setTab} />
            <TimeChips selected={times} onToggle={(m) => setTimes((s) => toggleTime(s, m))} />
            {anyOrigin && <OriginChip on={liveOrigin} onToggle={() => setOriginOnly((v) => !v)} />}
            <SortChips sort={sort} dir={dir} onPress={pressSort} />
          </div>
          <div data-testid="toolbar-search" className="w-[260px] shrink-0 max-sm:order-first max-sm:w-full">
            <SearchBox value={q} onChange={setQ} />
          </div>
        </div>

        {error ? (
          <ErrorState message={error} onRetry={retry} />
        ) : !all ? (
          <p className="flex items-center gap-2 py-10 text-body text-text-muted">
            <Loader2 size={18} className="animate-spin" aria-hidden /> 불러오는 중
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            <section ref={listTop} aria-labelledby="all-h" className="scroll-mt-4">
              <h2 id="all-h" className="mb-3 flex items-baseline gap-2 text-[16px] font-semibold text-text">
                {view?.searching ? '검색 결과' : `${TRACK_TAB_LABEL[tab]} 과제`}
                <span className="tnum font-mono text-[14px] text-text-muted" aria-live="polite">
                  {tasks.length}개
                </span>
                {view?.searching && <span className="text-[13px] font-normal text-text-muted">탭과 상관없이 전체에서 찾았어요</span>}
              </h2>
              {tasks.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line-strong px-6 py-10 text-center text-[15px] text-text-muted">
                  {view?.searching
                    ? '검색어에 맞는 과제가 없습니다. 다른 말로 찾아 보세요.'
                    : '조건에 맞는 과제가 없습니다. 직군이나 시간을 바꿔 보세요.'}
                </p>
              ) : (
                <>
                  <ul className="grid grid-cols-1 gap-2 sm:max-[1023px]:grid-cols-2 lg:max-[1279px]:grid-cols-3 xl:grid-cols-4">
                    {pageTasks.map((t) => (
                      <TaskRow key={t.id} t={t} resumeId={resumeOf(resume, t)} onStart={onStart} />
                    ))}
                  </ul>
                  <Pagination page={safePage} totalPages={totalPages} onChange={goPage} label="과제 페이지" className="mt-6" />
                </>
              )}
            </section>
          </div>
        )}
      </div>
      {resuming && (
        <ResumeChoiceModal
          title={resuming.task.title}
          onResume={() => navigate(resumeUrl(resuming.attemptId))}
          onRestart={() => {
            const t = resuming.task
            setResuming(null)
            begin(t)
          }}
          onClose={() => setResuming(null)}
        />
      )}
      {picking && (
        <LanguagePickerModal
          title={picking.title}
          variants={picking.variants!}
          onPick={(id) => {
            setPicking(null)
            startNow(id)
          }}
          onClose={() => setPicking(null)}
        />
      )}
      {blocked && <StartBlockedModal message={blocked.message} creditShortage={blocked.creditShortage} onClose={close} />}
    </SelfShell>
  )
}
