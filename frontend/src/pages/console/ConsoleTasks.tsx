import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FileClock, FilePlus2, Search, X, type LucideIcon } from 'lucide-react'
import { cx } from '../../components/cx'
import { ErrorState } from '../../components/ErrorState'
import { CountUp, GradientText, Magnetic, RevealGroup, RevealItem, StageSection } from '../../components/fx'
import { ButtonLink } from '../../components/ui'
import { kindName, loadTasks, useTaskList } from '../../data/consoleTasks'
import { countTabs, filterTasks, firstTab, TAB_HINT, TAB_LABEL, TAB_ORDER, trackOf, type TaskTab, type TrackFilter } from '../../data/taskBoard'
import { useAuth } from '../../auth/auth'
import { retiredItems } from '../../data/taskExposure'
import { useTaskExposure } from '../../data/taskExposureQuery'
import { RetiredPanel } from './task/RetiredPanel'
import { PillTabs } from './ConsoleHero'
import { TRACK_ICON, USAGE_ICON } from '../../components/domainIcons'
import { TaskCard, TaskCardSkeleton } from './task/TaskCard'
import { CreateTaskButton, GeneratingButton } from './task/GenActionButtons'
import { useGenJobs } from './task/useGenJobs'

const TAB_ICON: Record<TaskTab, LucideIcon> = { draft: FileClock, public: USAGE_ICON.SELF, private: USAGE_ICON.LIVE }
const TAB_TONE: Record<TaskTab, { num: string; icon: string }> = {
  draft: { num: 'text-stage-caution', icon: 'bg-stage-caution/12 text-stage-caution' },
  public: { num: 'text-stage-brand', icon: 'bg-stage-brand/12 text-stage-brand' },
  private: { num: 'text-stage-text', icon: 'bg-stage-text/8 text-stage-text' },
}
const TABS = TAB_ORDER
/** 자동으로 실전에서 빠진 과제를 보는 탭. 관리자만, 노출 API 가 되는 서버에서만 보인다 */
const RETIRED = 'retired'
type BoardTab = TaskTab | typeof RETIRED
const MAX_QUERY = 100

function useBoardParams() {
  const [params, setParams] = useSearchParams()
  const tabParam = params.get('tab')
  const trackParam = params.get('track')
  const picked = TABS.find((v) => v === tabParam) ?? null
  const retiredParam = tabParam === RETIRED
  const track: TrackFilter = trackParam === 'DEV' || trackParam === 'BIZ' ? trackParam : 'ALL'
  const q = (params.get('q') ?? '').slice(0, MAX_QUERY)
  const update = useCallback(
    (patch: Record<string, string | null>, replace: boolean) =>
      setParams(
        () => {
          // 라우터가 아직 화면에 반영하지 못한 직전 변경(탭 클릭 직후 검색 입력 등)을 잃지 않게 주소창의 값에서 이어 간다
          const next = new URLSearchParams(window.location.search)
          for (const [k, v] of Object.entries(patch)) {
            if (v) next.set(k, v)
            else next.delete(k)
          }
          return next
        },
        { replace },
      ),
    [setParams],
  )
  return { picked, retiredParam, track, q, update }
}

export default function ConsoleTasks() {
  const { list, error } = useTaskList()
  const { doneSeq } = useGenJobs()
  const seenDone = useRef(doneSeq)
  useEffect(() => {
    if (doneSeq === seenDone.current) return
    seenDone.current = doneSeq
    void loadTasks()
  }, [doneSeq])
  const all = useMemo(() => list ?? [], [list])
  const counts = useMemo(() => countTabs(all), [all])
  const { picked, retiredParam, track, q, update } = useBoardParams()
  // 은퇴 탭은 관리자만. API 가 없거나 실패하면(404 등) 탭을 숨기고 목록만 보여 준다
  const admin = useAuth().user?.role === 'ADMIN'
  const exposure = useTaskExposure(admin).data ?? null
  const retiredCount = retiredItems(exposure?.items ?? []).length
  const showRetired = retiredParam && exposure != null
  const pickBoardTab = (v: BoardTab) => (v === RETIRED ? update({ tab: RETIRED }, false) : setPicked(v))
  const setPicked = (v: TaskTab) => update({ tab: v }, false)
  const setTrack = (v: TrackFilter) => update({ track: v === 'ALL' ? null : v }, false)
  // 입력창 글자는 따로 들고 있다가 주소에 반영한다(한글 조합 중에도 글자가 흔들리지 않게). 뒤로 가기 등으로 주소의 검색어가 바뀌면 입력창도 따라간다
  const inputRef = useRef<HTMLInputElement>(null)
  const [text, setText] = useState(q)
  const written = useRef(q)
  useEffect(() => {
    if (q !== written.current) {
      written.current = q
      setText(q)
    }
  }, [q])
  const setQ = (v: string) => {
    const next = v.slice(0, MAX_QUERY)
    written.current = next
    setText(next)
    update({ q: next.trim() ? next : null }, true)
  }
  const tab = picked ?? (list ? firstTab(counts) : 'draft')

  const rows = useMemo(() => filterTasks(all, { tab, track, q }, kindName), [all, tab, track, q])
  const trackCounts = useMemo(() => {
    const inTab = filterTasks(all, { tab, track: 'ALL', q }, kindName)
    return { ALL: inTab.length, DEV: inTab.filter((t) => trackOf(t) === 'DEV').length, BIZ: inTab.filter((t) => trackOf(t) === 'BIZ').length }
  }, [all, tab, q])
  const searching = q.trim() !== ''
  const filtered = track !== 'ALL' || searching
  const elsewhere = useMemo(
    () => (searching ? TABS.filter((v) => v !== tab).map((v) => ({ tab: v, n: filterTasks(all, { tab: v, track, q }, kindName).length })).filter((x) => x.n > 0) : []),
    [all, tab, track, q, searching],
  )

  return (
    <>
      <div className="flex flex-col gap-6 px-8 pt-6 pb-12">
        <Summary counts={counts} loading={list == null} tab={showRetired ? null : tab} onTab={setPicked} />

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <PillTabs<BoardTab>
              id="task-tabs"
              label="과제 상태"
              value={showRetired ? RETIRED : tab}
              onChange={pickBoardTab}
              tabs={[
                ...TABS.map((v) => ({
                  value: v as BoardTab,
                  hint: TAB_HINT[v],
                  label: (
                    <>
                      {TAB_LABEL[v]}
                      {v === 'draft' && counts.draft > 0 ? (
                        <span className="tnum inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-caution px-1.5 font-mono text-[13px] font-bold text-on-accent ">{counts.draft}</span>
                      ) : (
                        <span className="tnum font-mono text-[13px] opacity-80">{counts[v]}</span>
                      )}
                    </>
                  ),
                })),
                ...(exposure
                  ? [
                      {
                        value: RETIRED as BoardTab,
                        hint: '기준보다 많은 회사가 써서 자동으로 실전에서 빠진 과제예요',
                        label: (
                          <>
                            은퇴
                            <span className="tnum font-mono text-[13px] opacity-80">{retiredCount}</span>
                          </>
                        ),
                      },
                    ]
                  : []),
              ]}
            />
            <label className={cx('relative ml-auto w-full sm:w-[320px]', showRetired && 'hidden')}>
              <span className="sr-only">과제 검색</span>
              <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-text-faint" aria-hidden />
              <input
                ref={inputRef}
                type="search"
                value={text}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  // 한글 조합 중 Esc·Enter 는 글자 확정용이라 건드리지 않는다
                  if (e.nativeEvent.isComposing || e.keyCode === 229) return
                  if (e.key === 'Escape' && text) {
                    e.preventDefault()
                    setQ('')
                  }
                }}
                maxLength={MAX_QUERY}
                autoComplete="off"
                spellCheck={false}
                placeholder="제목, 소개, 주제, 코드로 찾기"
                className="h-11 w-full [&::-webkit-search-cancel-button]:hidden rounded-full border border-line-strong bg-panel pr-9 pl-10 text-[14px] outline-none focus:border-brand focus:shadow-[0_0_0_3px_rgb(108_71_255/0.15)]"
              />
              {text && (
                <button type="button" aria-label="검색어 지우기" title="검색어 지우기" onClick={() => (setQ(''), inputRef.current?.focus())} className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-text-faint hover:text-text">
                  <X size={14} aria-hidden />
                </button>
              )}
            </label>
          </div>
          <div className={cx('flex items-center gap-2', showRetired && 'hidden')}>
            <div role="radiogroup" aria-label="직군" className="flex w-fit gap-0.5 rounded-full bg-panel-raised p-0.5">
              {(
                [
                  ['ALL', '전체'],
                  ['DEV', '개발'],
                  ['BIZ', '비개발'],
                ] as const
              ).map(([v, l]) => {
                const Icon = v === 'ALL' ? null : TRACK_ICON[v]
                return (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={track === v}
                    onClick={() => setTrack(v)}
                    className={cx('inline-flex h-7 items-center gap-1 rounded-full px-3 text-[13px] font-semibold transition-colors', track === v ? 'bg-white text-text shadow-sm' : 'text-text-muted hover:text-text')}
                  >
                    {Icon && <Icon size={13} aria-hidden />}
                    {l}
                    <span className="tnum font-mono text-[12px] font-medium opacity-70">{trackCounts[v]}</span>
                  </button>
                )
              })}
            </div>
          </div>
          <p role="status" aria-live="polite" className="sr-only">
            {searching && list != null ? (rows.length === 0 ? '검색 결과가 없어요.' : `검색 결과 ${rows.length}개`) : ''}
          </p>
        </div>

        {showRetired ? (
          <RetiredPanel items={exposure.items} />
        ) : error && list == null ? (
          <ErrorState message={error} onRetry={() => void loadTasks()} />
        ) : list == null ? (
          <ul aria-label="과제를 불러오는 중" className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3">
            {[0, 1, 2].map((i) => (
              <TaskCardSkeleton key={i} />
            ))}
          </ul>
        ) : (
          <>
            {error && <ErrorState compact message={error} onRetry={() => void loadTasks()} />}
            {rows.length === 0 ? (
              <Empty tab={tab} filtered={filtered} total={all.length} elsewhere={elsewhere} onTab={setPicked} onClear={() => (written.current = '', setText(''), update({ track: null, q: null }, false))} />
            ) : (
              <RevealGroup as="ul" key={`${tab}-${track}`} className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3">
                {rows.map((t) => (
                  <RevealItem key={t.id} as="li" className="flex">
                    <TaskCard task={t} />
                  </RevealItem>
                ))}
              </RevealGroup>
            )}
          </>
        )}
      </div>

    </>
  )
}

function Summary({ counts, loading, tab, onTab }: { counts: Record<TaskTab, number>; loading: boolean; tab: TaskTab | null; onTab: (t: TaskTab) => void }) {
  const next = loading
    ? '과제를 불러오는 중이에요.'
    : counts.draft > 0
      ? `검수 전 과제 ${counts.draft}개가 사람의 확인을 기다려요. 확인하고 공개하세요.`
      : '검수할 과제가 없어요. 새 과제를 만들어 보세요.'
  return (
    <StageSection aria-label="과제 요약" className="px-8 py-7">
      <div className="flex flex-wrap items-center gap-x-10 gap-y-6">
        <div className="min-w-[260px] flex-1">
          <p className="label text-stage-brand">TASK STUDIO</p>
          <h1 className="mt-1 text-[30px] leading-10 font-extrabold tracking-[-0.03em] break-keep text-stage-text">
            과제를 만들고, <GradientText>검수</GradientText>하고, 내보내요
          </h1>
          <p className="mt-2 text-[15px] font-medium break-keep text-stage-muted" aria-live="polite">
            {next}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Magnetic className="inline-block">
              <CreateTaskButton size="lg" />
            </Magnetic>
            <GeneratingButton size="lg" />
          </div>
        </div>
        <div role="group" aria-label="상태별 과제 수" className="grid w-full grid-cols-3 gap-3 lg:w-auto">
          {TABS.map((v) => {
            const Icon = TAB_ICON[v]
            const on = tab === v
            return (
              <button
                key={v}
                type="button"
                onClick={() => onTab(v)}
                aria-pressed={on}
                className={cx(
                  'glass-stage flex min-w-[150px] flex-col gap-2 rounded-2xl border px-5 py-4 text-left transition-[transform,box-shadow,border-color] duration-150 hover:-translate-y-0.5 hover:shadow-md',
                  on ? 'border-stage-line-strong shadow-md ring-2 ring-stage-brand/40' : 'border-stage-line',
                )}
              >
                <span className="flex items-center gap-2">
                  <span className={cx('inline-flex size-8 items-center justify-center rounded-lg', TAB_TONE[v].icon)}>
                    <Icon size={17} aria-hidden className={v === 'draft' && counts.draft > 0 ? 'rec-pulse' : undefined} />
                  </span>
                  <span className="text-[14px] font-bold text-stage-text">{TAB_LABEL[v]}</span>
                </span>
                <span className="flex items-baseline gap-1">
                  {loading ? (
                    <span className="font-mono text-[40px] leading-[48px] font-semibold text-stage-faint">-</span>
                  ) : (
                    <CountUp value={counts[v]} className={cx('font-mono text-[40px] leading-[48px] font-semibold', counts[v] > 0 ? TAB_TONE[v].num : 'text-stage-faint')} />
                  )}
                  <span className="text-[13px] font-medium text-stage-muted">개</span>
                </span>
                <span className="text-[12px] leading-4 break-keep text-stage-muted">{v === 'public' ? '누구나 풀 수 있어요' : v === 'private' ? '회차에만 써요' : '검수를 기다려요'}</span>
              </button>
            )
          })}
        </div>
      </div>
    </StageSection>
  )
}

function Empty({ tab, filtered, total, elsewhere, onTab, onClear }: { tab: TaskTab; filtered: boolean; total: number; elsewhere: { tab: TaskTab; n: number }[]; onTab: (t: TaskTab) => void; onClear: () => void }) {
  const Icon = TAB_ICON[tab]
  const text = filtered
    ? '조건에 맞는 과제가 없어요. 직군이나 검색어를 바꿔 보세요.'
    : total === 0
      ? '아직 과제가 하나도 없어요. AI에게 첫 과제를 맡겨 볼까요?'
      : tab === 'draft'
        ? '검수할 과제가 없어요. 모두 확인했어요!'
        : tab === 'public'
          ? '아직 자가진단 과제가 없어요. 검수 전 과제를 확인하고 올려 보세요.'
          : '아직 실전 과제가 없어요. 회차에 쓸 과제를 만들어 보세요.'
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-line-strong bg-panel/70 px-6 py-16 text-center">
      <span className="relative inline-flex size-16 items-center justify-center rounded-2xl bg-brand-dim text-brand">
        <span aria-hidden className="absolute inset-0 rounded-2xl bg-brand/10 blur-xl" />
        <Icon size={28} strokeWidth={1.75} aria-hidden className="relative" />
      </span>
      <p className="max-w-[420px] text-[16px] font-semibold break-keep text-text">{text}</p>
      {elsewhere.length > 0 && (
        <p className="text-[14px] font-medium text-text-muted">
          {elsewhere.map((x, i) => (
            <span key={x.tab}>
              {i > 0 && ', '}
              <button type="button" onClick={() => onTab(x.tab)} className="font-semibold text-brand hover:underline">
                {TAB_LABEL[x.tab]} {x.n}개
              </button>
            </span>
          ))}
          에는 있어요.
        </p>
      )}
      {filtered ? (
        <button type="button" onClick={onClear} className="text-[14px] font-semibold text-brand hover:underline">
          거르기 풀기
        </button>
      ) : (
        <ButtonLink to="/console/tasks/new" variant="primary">
          <FilePlus2 size={16} aria-hidden /> 과제 만들기
        </ButtonLink>
      )}
    </div>
  )
}
