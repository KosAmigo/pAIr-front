import { useEffect, useId, useRef, useState } from 'react'
import { Tooltip } from '../../components/Tooltip'
import {
  AppWindow,
  BellRing,
  BookOpen,
  Camera,
  ClipboardPaste,
  EyeOff,
  Film,
  Hand,
  Link2,
  ScreenShare,
  ScreenShareOff,
  Loader2,
  Maximize2,
  Monitor,
  MousePointer2,
  PersonStanding,
  ScanFace,
  Smartphone,
  Users,
  Volume2,
  VolumeX,
  ImageOff,
  ShieldCheck,
  ShieldAlert,
  Tablet,
  StickyNote,
  Watch,
  CirclePause,
  type LucideIcon,
  WifiOff,
  X,
} from 'lucide-react'
import { cx } from '../../components/cx'
import { ErrorState } from '../../components/ErrorState'
import { canReviewProctor, useAuth } from '../../auth/auth'
import {
  consoleApi,
  type EventReview,
  type EventType,
  type ParticipantView,
  type ProctorEventView,
  type SessionSummary,
} from '../../consoleApi'
import { useBlobUrl } from '../../data/blobUrl'
import { EVENT_LABEL, isCameraEvent, useLoad } from '../../data/consoleSessions'
import { queryKeys } from '../../data/queryKeys'
import { LIVE_VIEW_ENABLED } from '../../proctor/features'
import { countUnconfirmed, serverCheckBadge } from '../../proctor/core/serverCheck'
import { Button } from '../../components/ui'
import { ConfirmModal, Modal } from './common'
import { fmtTime, useNow } from './format'
import { describeEvent } from './eventDetail'
import { pickThumbFrame, thumbKind } from './eventThumb'
import LiveWatch from './LiveWatch'
import { EvidenceClipModal } from './EvidenceClip'
import { EpisodeHead, useEpisodeKeys } from './EpisodeHead'
import { episodesOf, isShortEpisode, type Episode } from './episodes'
import { StreamRangeModal } from './StreamRange'
import { Loading } from './Loading'
import NoticeSender from './NoticeSender'
import { RetentionBar } from './RetentionBar'
import { loadSoundPref, playAlertSound, saveSoundPref } from './alertSound'
import { useNewEvents } from './useNewEvents'
import { EventSourceTabs, panelId, tabId } from './EventSourceTabs'
import { countByTab, inTab, isOpenEvent, type EventTab } from './eventTabs'

const ICON: Record<EventType, LucideIcon> = {
  TAB_HIDDEN: AppWindow,
  WINDOW_BLUR: EyeOff,
  MOUSE_LEAVE: MousePointer2,
  PASTE: ClipboardPaste,
  FULLSCREEN_EXIT: Maximize2,
  NO_FACE: ScanFace,
  MULTI_FACE: Users,
  HEAD_TURN: ScanFace,
  HEAD_DOWN: ScanFace,
  GAZE_AWAY: EyeOff,
  TORSO_SHIFT: PersonStanding,
  TORSO_TURN: PersonStanding,
  HAND_MISSING: Hand,
  HAND_MOVED: Hand,
  ARM_MOVE: Hand,
  PHONE: Smartphone,
  EXTRA_SCREEN: Monitor,
  BOOK: BookOpen,
  PHONE_DISCONNECTED: Smartphone,
  CONNECTION_LOST: WifiOff,
  LINK_EXPIRED: WifiOff,
  LINK_RESTORED: Link2,
  SCREEN_STOPPED: ScreenShareOff,
  SCREEN_PARTIAL: ScreenShare,
  SCREEN_RESTARTED: ScreenShare,
  HANDS_OUT: Hand,
  HAND_OUT_ONE: Hand,
  TABLET: Tablet,
  NOTE: StickyNote,
  SMARTWATCH: Watch,
  PHONE_MOVED: Smartphone,
  SUPERVISION_PAUSED: CirclePause,
}
const LOW = 0.8
/** 묶음 판정 한 번에 보내는 이벤트 수 상한 (백엔드 BulkReviewRequest 와 같다) */
const BULK_MAX = 200

const elapsed = (s: SessionSummary, iso: string) => {
  const sec = Math.max(0, Math.round((Date.parse(iso) - Date.parse(s.startsAt)) / 1000))
  return `${String(Math.floor(sec / 3600)).padStart(2, '0')}:${String(Math.floor((sec % 3600) / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`
}

type Filter = 'all' | 'open' | 'suspect'
const byTime = (list: ProctorEventView[]) => [...list].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt))

export default function ProctorPanel({
  session,
  p,
  pollMs,
  className,
  onRestored,
}: {
  session: SessionSummary
  p: ParticipantView
  pollMs?: number
  className?: string
  /** 만료된 링크를 되살린 뒤 부른다. 대상자 목록(linkExpired)을 다시 불러오는 데 쓴다 */
  onRestored?: () => void
}) {
  const { user } = useAuth()
  const [filter, setFilter] = useState<Filter>('all')
  const [tab, setTab] = useState<EventTab>('all')
  const tabBase = useId()
  const [focus, setFocus] = useState<number | null>(null)
  const [photo, setPhoto] = useState<ProctorEventView | null>(null)
  const [clipFor, setClipFor] = useState<ProctorEventView | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [confirmRestore, setConfirmRestore] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [restoreError, setRestoreError] = useState<string | null>(null)
  // 연결 유예를 넘겨 링크가 만료된 응시자는 매니저·감독관·관리자가 되살릴 수 있다 (시험 시간은 연장되지 않는다)
  const canRestore = canReviewProctor(user?.role) && session.phase === 'LIVE' && p.linkExpired && !p.submittedAt
  const loaded = useLoad(
    session.proctoring ? queryKeys.consoleParticipantEvents(session.id, p.id) : null,
    () => consoleApi.participantEvents(session.id, p.id),
    pollMs,
  )
  // 증거 구간(이벤트 앞 8초·뒤 4초 사진)이 있는 이벤트 → 장수
  const clips = useLoad(session.proctoring ? queryKeys.consoleClips(session.id) : null, () => consoleApi.clips(session.id), pollMs)
  const events = byTime(loaded.data ?? [])
  // 브라우저 이벤트는 이력만 보여 주므로 새 이벤트 알림·미확인 수에 세지 않는다 (판정 대상은 카메라 이벤트)
  const fresh = useNewEvents(`${session.id}-${p.id}`, loaded.data?.filter(isCameraEvent) ?? null)
  const [soundOn, setSoundOn] = useState(loadSoundPref)
  const alertedCount = useRef(0)
  // 알림음은 알림 묶음(심각 유형·카메라+브라우저 겹침·30초 넘는 이벤트)에 든 새 이벤트에만 울린다. 짧은 고개 돌림 하나로는 울리지 않는다
  const allEpisodes = episodesOf(events)
  const alertingIds = new Set(allEpisodes.filter((ep) => ep.alerting).flatMap((ep) => ep.events.map((e) => e.id)))
  const freshCount = fresh.items.filter((e) => alertingIds.has(e.id)).length
  useEffect(() => {
    // 새 알림 이벤트가 늘었을 때만 울린다 (확인해서 비워지거나 소리를 켜고 끌 때는 울리지 않는다)
    if (soundOn && freshCount > alertedCount.current) playAlertSound()
    alertedCount.current = freshCount
  }, [freshCount, soundOn])
  const toggleSound = () => {
    const next = !soundOn
    setSoundOn(next)
    saveSoundPref(next)
    if (next) playAlertSound() // 켜자마자 한 번 들려 줘서 소리가 나는지 확인하게 한다
  }
  const freshIds = new Set(fresh.items.map((e) => e.id))
  const latestFresh = fresh.items.length ? byTime(fresh.items)[fresh.items.length - 1] : null
  const unconfirmed = countUnconfirmed(events)
  const showFresh = () => {
    if (!latestFresh) return
    setFilter('all')
    setTab('all')
    setFocus(latestFresh.id)
    fresh.dismiss()
    // 필터를 '전체'로 돌린 뒤 카드가 그려지고 나서 움직인다
    window.setTimeout(() => document.getElementById(`ev-${latestFresh.id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50)
  }
  // 출처 탭은 서버 추론 회차에서만 쓴다. 끈 회차는 브라우저 이벤트뿐이라 탭 없이 전부 보여 준다
  const tabsOn = session.serverVision === true
  const activeTab: EventTab = tabsOn ? tab : 'all'
  const tabCounts = countByTab(events)
  const tabEvents = events.filter((e) => inTab(e, activeTab))
  const openCount = tabEvents.filter(isOpenEvent).length
  const suspectCount = tabEvents.filter((e) => e.review === 'SUSPECT').length
  const shown = tabEvents.filter((e) => (filter === 'open' ? isOpenEvent(e) : filter === 'suspect' ? e.review === 'SUSPECT' : true))
  const span = Date.parse(session.endsAt) - Date.parse(session.startsAt)
  const pos = (iso: string) => Math.min(100, Math.max(0, ((Date.parse(iso) - Date.parse(session.startsAt)) / span) * 100))
  const review = (e: ProctorEventView, r: EventReview | null, note: string | undefined) => {
    setSaveError(null)
    consoleApi.review(session.id, e.id, r, note).then(
      (u) => loaded.setData((list) => list && list.map((x) => (x.id === u.id ? u : x))),
      (err: unknown) => setSaveError(err instanceof Error ? err.message : String(err)),
    )
  }

  const merge = (updated: ProctorEventView[]) => {
    const byId = new Map(updated.map((u) => [u.id, u]))
    loaded.setData((list) => list && list.map((x) => byId.get(x.id) ?? x))
  }
  // 묶음 판단: 묶음의 카메라 이벤트에 같은 판정을 한 번에 저장한다 (브라우저 이벤트는 이력)
  const reviewEpisodes = (eps: readonly Episode<ProctorEventView>[], r: EventReview | null) => {
    const ids = eps.flatMap((ep) => ep.camera.map((e) => e.id))
    if (!ids.length) return
    setSaveError(null)
    const chunks = Array.from({ length: Math.ceil(ids.length / BULK_MAX) }, (_, i) => ids.slice(i * BULK_MAX, (i + 1) * BULK_MAX))
    // shortcut: 묶음 판정 API 가 아직 배포되지 않은 서버면 한 건씩 저장한다. 백엔드 main 배포 뒤 이 대체 경로는 지운다
    const oneByOne = () => Promise.all(ids.map((id) => consoleApi.review(session.id, id, r)))
    Promise.all(chunks.map((c) => consoleApi.reviewAll(session.id, c, r)))
      .catch(oneByOne)
      .then(
        (lists) => merge(lists.flat()),
        (err: unknown) => setSaveError(err instanceof Error ? err.message : String(err)),
      )
  }
  const shownEpisodes = episodesOf(shown)
  const canJudge = canReviewProctor(user?.role)
  useEpisodeKeys({
    episodes: shownEpisodes,
    focus,
    setFocus,
    onReview: (ep, r) => reviewEpisodes([ep], r),
    enabled: session.proctoring && canJudge,
  })
  // 시험 뒤 검토: 알림 대상이 아니고 짧은 미판단 묶음은 한 번에 '문제 없음'으로 넘긴다
  const shortEpisodes = session.phase === 'ENDED' && canJudge ? allEpisodes.filter(isShortEpisode) : []

  const restore = () => {
    setRestoring(true)
    setRestoreError(null)
    consoleApi.restoreLink(session.id, p.id).then(
      () => {
        setRestoring(false)
        setConfirmRestore(false)
        loaded.reload()
        onRestored?.()
      },
      (err: unknown) => {
        setRestoring(false)
        setConfirmRestore(false)
        setRestoreError(err instanceof Error ? err.message : String(err))
      },
    )
  }

  return (
    <section
      className={cx('flex flex-col overflow-hidden rounded-xl border border-line bg-panel shadow-md', className)}
      aria-label="감독 기록"
    >
      <header className="border-b border-line bg-[linear-gradient(120deg,var(--color-brand-dim),transparent_70%)] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="label">PROCTORING</span>
          {unconfirmed > 0 && (
            <Tooltip label="서버가 사진에서 찾지 못한 이벤트입니다. 직접 확인해 주세요">
              <span className="rounded-sm bg-caution/15 px-1.5 py-0.5 text-[12px] font-semibold text-caution">
                서버 미확인 {unconfirmed}건
              </span>
            </Tooltip>
          )}
          <span className={cx('tnum ml-auto font-mono text-[12px]', fresh.items.length ? 'font-semibold text-alert' : 'text-text-muted')}>
            이벤트 {events.length}건
          </span>
          <Tooltip label={soundOn ? '알림음 켜짐 (누르면 끔)' : '알림음 꺼짐 (누르면 켬)'}>
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={soundOn}
              aria-label={soundOn ? '새 이벤트 알림음 끄기' : '새 이벤트 알림음 켜기'}
              className={cx(
                'inline-flex size-7 items-center justify-center rounded-md hover:bg-panel-raised',
                soundOn ? 'text-brand' : 'text-text-faint',
              )}
            >
              {soundOn ? <Volume2 size={15} aria-hidden /> : <VolumeX size={15} aria-hidden />}
            </button>
          </Tooltip>
        </div>
        {latestFresh && (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 rounded-md border border-alert bg-alert/10 px-3 py-2 text-[13px] text-alert"
          >
            <BellRing size={16} className="shrink-0 animate-pulse" aria-hidden />
            <span className="min-w-0 flex-1 break-keep">
              <strong className="font-semibold">새 이벤트{fresh.items.length > 1 && ` ${fresh.items.length}건`}</strong> ·{' '}
              {EVENT_LABEL[latestFresh.type] ?? latestFresh.type}
              <span className="tnum ml-1 font-mono text-[12px]">{elapsed(session, latestFresh.startedAt)}</span>
            </span>
            <Button size="sm" variant="secondary" onClick={showFresh}>
              확인하기
            </Button>
            <button
              type="button"
              onClick={fresh.dismiss}
              aria-label="알림 닫기"
              className="inline-flex size-7 shrink-0 items-center justify-center rounded-md hover:bg-alert/15"
            >
              <X size={15} aria-hidden />
            </button>
          </div>
        )}
        {session.proctoring ? (
          <p className="mt-1 text-[13px] text-text-muted">{p.enteredAt ? `${fmtTime(p.enteredAt)} 입장` : '아직 입장 전'}</p>
        ) : (
          <p className="mt-1 text-[13px] text-text-muted">감독을 쓰지 않은 회차입니다.</p>
        )}
        {session.proctoring && session.phase === 'ENDED' && (
          <RetentionBar sessionId={session.id} serverVision={session.serverVision === true} className="mt-3" />
        )}
        {canRestore && (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 rounded-md border border-alert/40 bg-alert/10 px-3 py-2 text-[13px] text-alert"
          >
            <WifiOff size={16} className="shrink-0" aria-hidden />
            <span className="min-w-0 flex-1 break-keep">연결이 5분 넘게 끊겨 입장 링크가 만료되었습니다.</span>
            <Button size="sm" variant="secondary" onClick={() => setConfirmRestore(true)}>
              링크 복구
            </Button>
          </div>
        )}
      </header>
      {restoreError && <ErrorState compact className="mx-4 mt-3" message={`링크를 되살리지 못했습니다: ${restoreError}`} />}

      {/* 실시간 영상: 스위치(LIVE_VIEW_ENABLED)가 켜져 있을 때만. 응시 중인 응시자만, 열었을 때만 응시자 PC 가 영상을 보낸다 */}
      {LIVE_VIEW_ENABLED && session.proctoring && session.phase === 'LIVE' && p.enteredAt && !p.submittedAt && (
        <LiveWatch key={p.id} sessionId={session.id} participantId={p.id} />
      )}
      {session.proctoring && loaded.error && <ErrorState compact className="m-4" message={loaded.error} onRetry={loaded.reload} />}
      {session.proctoring && loaded.loading && <Loading text="감독 이벤트를 불러오는 중" className="py-8" />}
      {saveError && <ErrorState compact className="mx-4 mt-3" message={`판단을 저장하지 못했습니다: ${saveError}`} />}

      {session.proctoring && loaded.data && (
        <>
          <div className="border-b border-line px-4 py-4">
            <div className="relative h-6">
              <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-panel-raised" />
              {/* 아래 목록과 같은 기준(출처 탭 + 미확인·부정 의심 필터)으로 거른 이벤트만 점으로 보인다 */}
              {shown.map((e) => {
                const at = pos(e.startedAt)
                const label = EVENT_LABEL[e.type]
                const time = elapsed(session, e.startedAt)
                return (
                  <span key={e.id} className="absolute top-1/2 flex -translate-x-1/2 -translate-y-1/2" style={{ left: `${at}%` }}>
                    <Tooltip
                      label={
                        <>
                          <i
                            className={cx('size-2 shrink-0', isCameraEvent(e) ? 'rounded-full bg-alert' : 'rotate-45 bg-caution')}
                            aria-hidden
                          />
                          <span className="font-semibold">{label}</span>
                          <span className="tnum font-mono text-[12px] text-text-muted">{time}</span>
                        </>
                      }
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setFocus(e.id)
                          document.getElementById(`ev-${e.id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
                        }}
                        aria-label={`${label} ${time}`}
                        className={cx(
                          'size-3 border-2 border-panel',
                          isCameraEvent(e) ? 'rounded-full bg-alert' : 'rotate-45 rounded-[2px] bg-caution',
                          focus === e.id && 'ring-2 ring-brand',
                          freshIds.has(e.id) && 'animate-pulse ring-2 ring-alert',
                        )}
                      />
                    </Tooltip>
                  </span>
                )
              })}
            </div>
            <div className="tnum mt-1 flex justify-between font-mono text-[11px] text-text-faint">
              <span>00:00</span>
              <span>{Math.round(span / 60_000)}분</span>
            </div>
          </div>

          {tabsOn && <EventSourceTabs base={tabBase} value={activeTab} counts={tabCounts} onChange={setTab} />}
          <div
            role={tabsOn ? 'tabpanel' : undefined}
            id={tabsOn ? panelId(tabBase) : undefined}
            aria-labelledby={tabsOn ? tabId(tabBase, activeTab) : undefined}
          >
            <div role="radiogroup" aria-label="이벤트 거르기" className="flex gap-1.5 px-4 pt-3">
              {(
                [
                  ['all', `전체 ${tabEvents.length}`],
                  ['open', `미확인 ${openCount}`],
                  ['suspect', `부정 의심 ${suspectCount}`],
                ] as const
              ).map(([v, l]) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={filter === v}
                  onClick={() => setFilter(v)}
                  className={cx(
                    'h-7 rounded-full px-3 text-[13px] font-medium',
                    filter === v ? 'bg-brand-dim text-brand' : 'bg-panel-raised text-text-muted hover:text-text',
                  )}
                >
                  {l}
                </button>
              ))}
            </div>

            {(shortEpisodes.length > 0 || (canJudge && shownEpisodes.length > 0)) && (
              <div className="flex flex-wrap items-center gap-2 px-4 pt-3 text-[12px] text-text-muted">
                {canJudge && <span>J/K 묶음 이동 · 1 문제 없음 · 2 부정 의심</span>}
                {shortEpisodes.length > 0 && (
                  <Button size="sm" variant="secondary" className="ml-auto" onClick={() => reviewEpisodes(shortEpisodes, 'OK')}>
                    짧은 묶음 {shortEpisodes.length}개 한 번에 문제 없음
                  </Button>
                )}
              </div>
            )}
            <ol className="fx-cards flex flex-col gap-3 p-4">
              {shown.length === 0 && (
                <li className="py-8 text-center text-[14px] text-text-muted">
                  {tabEvents.length ? '조건에 맞는 이벤트가 없습니다.' : '감독 이벤트가 없습니다.'}
                </li>
              )}
              {shownEpisodes.flatMap((ep) => [
                ...(ep.events.length > 1
                  ? [
                      <EpisodeHead
                        key={`ep-${ep.key}`}
                        ep={ep}
                        time={elapsed(session, ep.events[0].startedAt)}
                        focused={ep.events.some((e) => e.id === focus)}
                        canReview={canJudge}
                        onReview={(r) => reviewEpisodes([ep], r)}
                      />,
                    ]
                  : []),
                ...ep.events.map((e) => (
                  <EventCard
                    key={e.id}
                    e={e}
                    sessionId={session.id}
                    time={elapsed(session, e.startedAt)}
                    focused={focus === e.id}
                    fresh={freshIds.has(e.id)}
                    clipCount={clips.data?.[String(e.id)] ?? 0}
                    serverVision={session.serverVision === true}
                    onClip={() => setClipFor(e)}
                    onPhoto={() => setPhoto(e)}
                    onReview={(r, note) => review(e, r, note)}
                  />
                )),
              ])}
            </ol>
          </div>
        </>
      )}
      {/* 감독관이 먼저 볼 것은 타임라인과 이벤트라서, 경고 보내기는 그 아래에 둔다 */}
      {session.proctoring && session.phase === 'LIVE' && p.enteredAt && !p.submittedAt && (
        <NoticeSender key={p.id} sessionId={session.id} participantId={p.id} />
      )}

      {confirmRestore && (
        <ConfirmModal
          title={`${p.name}님의 링크를 되살릴까요?`}
          body="응시자가 같은 링크로 다시 들어와 이어서 풀 수 있습니다. 종료 시각은 그대로이고 끊긴 동안 흐른 시간은 돌려주지 않습니다. 누가 되살렸는지는 감독 기록에 남습니다."
          confirm={restoring ? '처리 중' : '되살리기'}
          disabled={restoring}
          onConfirm={restore}
          onClose={() => !restoring && setConfirmRestore(false)}
        />
      )}

      {clipFor && clipFor.type === 'SUPERVISION_PAUSED' && (
        <StreamRangeModal sessionId={session.id} participantId={p.id} event={clipFor} onClose={() => setClipFor(null)} />
      )}
      {clipFor && clipFor.type !== 'SUPERVISION_PAUSED' && (
        <EvidenceClipModal
          sessionId={session.id}
          eventId={clipFor.id}
          title={EVENT_LABEL[clipFor.type] ?? clipFor.type}
          detail={clipFor.detail}
          startedAt={clipFor.startedAt}
          source={clipFor.source}
          onClose={() => setClipFor(null)}
        />
      )}
      {photo && (
        <Modal title={`${EVENT_LABEL[photo.type]} 스냅샷`} onClose={() => setPhoto(null)} actions={null}>
          <Snapshot sessionId={session.id} eventId={photo.id} />
          <p className="tnum mt-3 font-mono text-[13px]">
            {elapsed(session, photo.startedAt)}
            {photo.confidence != null && ` │ 확신도 ${photo.confidence.toFixed(2)}`}
          </p>
        </Modal>
      )}
    </section>
  )
}

function EventCard({
  e,
  time,
  focused,
  fresh,
  sessionId,
  clipCount,
  serverVision,
  onClip,
  onPhoto,
  onReview,
}: {
  e: ProctorEventView
  time: string
  focused: boolean
  /** 방금 들어와 아직 확인하지 않은 이벤트 */
  fresh: boolean
  sessionId: number
  /** 증거 구간 사진 장수 (0 이면 없음) */
  clipCount: number
  /** 서버 추론 회차: 사진이 이벤트를 연 순간에 승격되므로 사진 수를 모르는 채로도 구간 보기를 연다 */
  serverVision: boolean
  onClip: () => void
  onPhoto: () => void
  onReview: (r: EventReview | null, note: string | undefined) => void
}) {
  const { user } = useAuth()
  const canReview = canReviewProctor(user?.role)
  const [note, setNote] = useState(e.reviewNote ?? '')
  const Icon = ICON[e.type] ?? Camera
  const low = e.confidence != null && e.confidence < LOW
  const cam = isCameraEvent(e)
  const detailLines = describeEvent(e.type, e.detail)
  const check = serverCheckBadge(e)
  const now = useNow(10_000)
  const thumb = thumbKind({
    snapshot: e.snapshot,
    snapshotMissing: e.snapshotMissing,
    clipCount,
    serverVision,
    camera: cam,
    eventAgeMs: now - Date.parse(e.startedAt),
  })
  return (
    <li
      id={`ev-${e.id}`}
      className={cx(
        'relative overflow-hidden rounded-md border bg-panel transition-shadow',
        focused ? 'border-brand shadow-md' : 'border-line',
        cam && !e.review && 'border-l-2 border-l-caution',
        fresh && 'ring-2 ring-alert',
      )}
    >
      <div className={cx('flex gap-3 p-3', low && 'opacity-60')}>
        <span
          className={cx(
            'inline-flex size-9 shrink-0 items-center justify-center rounded-md',
            cam ? 'bg-alert/10 text-alert' : 'bg-caution/10 text-caution',
          )}
        >
          <Icon size={18} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="text-[15px] font-semibold text-text">{EVENT_LABEL[e.type] ?? e.type}</p>
            {fresh && <span className="rounded-sm bg-alert px-1.5 text-[11px] font-bold text-white">NEW</span>}
            {low && <span className="rounded-sm bg-panel-raised px-1.5 text-[11px] font-semibold text-text-muted">확신도 낮음</span>}
            {check && (
              <Tooltip label={check.hint}>
                <span
                  className={cx(
                    'rounded-sm px-1.5 text-[11px] font-semibold',
                    check.tone === 'caution' && 'bg-caution/15 text-caution',
                    check.tone === 'signal' && 'bg-signal/10 text-signal',
                    check.tone === 'neutral' && 'bg-panel-raised text-text-muted',
                  )}
                >
                  {check.label}
                </span>
              </Tooltip>
            )}
          </div>
          {/* 썸네일 때문에 폭이 좁아도 '확신도 0.90' 같은 값이 중간에서 끊기지 않게 항목별로 줄을 바꾼다 */}
          <p className="tnum flex flex-wrap gap-x-3 font-mono text-[12px] text-text-muted">
            <span className="whitespace-nowrap">{time}</span>
            {e.durationMs > 0 && <span className="whitespace-nowrap">{(e.durationMs / 1000).toFixed(e.durationMs < 10000 ? 1 : 0)}초</span>}
            {e.confidence != null && <span className="whitespace-nowrap">확신도 {e.confidence.toFixed(2)}</span>}
          </p>
          {detailLines.map((line) => (
            <p key={line} className="mt-1 text-[13px] break-keep text-text">
              {line}
            </p>
          ))}
          {(clipCount > 0 || e.type === 'SUPERVISION_PAUSED' || (serverVision && cam)) && (
            <button
              type="button"
              onClick={onClip}
              className="mt-1.5 inline-flex items-center gap-1 text-[13px] font-semibold text-brand hover:underline"
            >
              <Film size={14} aria-hidden />{' '}
              {e.type === 'SUPERVISION_PAUSED'
                ? '이 구간 사진 보기 (AI 감독이 멈춘 동안의 웹캠 사진)'
                : clipCount > 0
                  ? `증거 구간 보기 (${clipCount}장)`
                  : '증거 구간 보기'}
            </button>
          )}
        </div>
        {(thumb === 'clip' || thumb === 'pending' || thumb === 'absent') && (
          <ClipThumb sessionId={sessionId} event={e} clipCount={clipCount} absent={thumb === 'absent'} onClip={onClip} />
        )}
        {(thumb === 'snapshot' || thumb === 'deleted') && (
          <Tooltip label={e.snapshot === 'deleted' ? '보관 기간이 지나 삭제됨' : '크게 보기'} className="inline-flex shrink-0">
            <button
              type="button"
              onClick={onPhoto}
              disabled={e.snapshot === 'deleted'}
              aria-label={e.snapshot === 'deleted' ? '보관 기간이 지나 삭제된 스냅샷' : '스냅샷 크게 보기'}
              className="w-24 shrink-0 overflow-hidden rounded-sm disabled:cursor-not-allowed"
            >
              {e.snapshot === 'deleted' ? (
                <span className="flex aspect-video flex-col items-center justify-center gap-0.5 bg-panel-raised text-[10px] leading-3 text-text-faint">
                  <ImageOff size={14} aria-hidden />
                  사진 없음 · 보관 기간 삭제
                </span>
              ) : (
                <span className="flex aspect-video w-full items-center justify-center bg-panel-raised text-text-faint">
                  <Camera size={16} aria-hidden />
                </span>
              )}
            </button>
          </Tooltip>
        )}
        {thumb === 'missing' && e.snapshotMissing && (
          <Tooltip label={MISSING_SNAPSHOT[e.snapshotMissing].hint} className="inline-flex shrink-0">
            <span className="flex aspect-video w-24 shrink-0 flex-col items-center justify-center gap-0.5 rounded-sm bg-panel-raised text-center text-[10px] leading-3 text-text-faint">
              <ImageOff size={14} aria-hidden />
              {MISSING_SNAPSHOT[e.snapshotMissing].label}
            </span>
          </Tooltip>
        )}
      </div>
      {cam && (
        <div className="border-t border-line bg-panel-raised/50 px-3 py-2.5">
          <div role="radiogroup" aria-label="판단" className="flex gap-2">
            {(
              [
                ['OK', '문제 없음', ShieldCheck, 'border-signal bg-signal/10 text-signal'],
                ['SUSPECT', '부정 의심', ShieldAlert, 'border-alert bg-alert/10 text-alert'],
              ] as const
            ).map(([v, l, I, on]) => (
              <Tooltip key={v} label={canReview ? undefined : '감독관만 판단할 수 있습니다'} className="flex flex-1">
                <button
                  type="button"
                  role="radio"
                  aria-checked={e.review === v}
                  disabled={!canReview}
                  onClick={() => onReview(e.review === v ? null : v, note || undefined)}
                  className={cx(
                    'inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md border text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                    e.review === v ? on : 'border-line-strong bg-panel text-text-muted hover:text-text',
                  )}
                >
                  <I size={15} aria-hidden /> {l}
                </button>
              </Tooltip>
            ))}
          </div>
          <input
            aria-label="판단 메모"
            value={note}
            onChange={(x) => setNote(x.target.value)}
            onBlur={() => e.review && note !== (e.reviewNote ?? '') && onReview(e.review, note)}
            readOnly={!canReview}
            placeholder={canReview ? '메모 (선택)' : '감독관만 판단할 수 있습니다'}
            className="mt-2 h-8 w-full rounded-sm border border-line bg-panel px-2 text-[13px] outline-none focus:border-brand"
          />
          {e.review && e.reviewedAt && (
            <p className="tnum mt-1.5 font-mono text-[11px] text-text-faint">
              {e.reviewedBy != null && `검토자 #${e.reviewedBy} │ `}
              {fmtTime(e.reviewedAt)}
            </p>
          )}
        </div>
      )}
    </li>
  )
}

/** 사진이 없는 이유 (보관 기간 삭제는 snapshot === 'deleted' 로 따로 보여 준다) */
const MISSING_SNAPSHOT = {
  LIMIT_EXCEEDED: {
    label: '사진 없음 · 상한 초과',
    hint: '한 응시자당 사진 상한(300장)을 넘어 서버가 사진을 받지 않았습니다. 이벤트 기록은 남아 있습니다',
  },
  UPLOAD_FAILED: {
    label: '사진 없음 · 업로드 실패',
    hint: '사진이 서버에 올라가지 못했습니다 (네트워크 오류, 브라우저 보관 한도 초과 등). 이벤트 기록은 남아 있습니다',
  },
} as const

/**
 * 이벤트 카드의 증거 구간 썸네일. 서버가 감지한 이벤트는 단일 스냅샷이 없고 증거 구간 사진만 있다.
 * 카드마다 요청이 늘지 않게: 화면에 보이기 전에는 아무것도 부르지 않고, 보이면 구간 정보(모달이 같은 키로 재사용) 한 번과
 * 이벤트 시각에 가장 가까운 사진 한 장만 받는다. 못 받거나 사진이 아직 없으면 중립 문구를 보여 주고, 누르면 증거 구간이 열린다.
 */
function ClipThumb({
  sessionId,
  event,
  clipCount,
  absent,
  onClip,
}: {
  sessionId: number
  event: ProctorEventView
  clipCount: number
  absent: boolean
  onClip: () => void
}) {
  const ref = useRef<HTMLButtonElement>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    const io = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) setSeen(true)
    })
    io.observe(el)
    return () => io.disconnect()
  }, [seen])
  const clip = useLoad(seen && clipCount > 0 ? queryKeys.consoleEventClip(sessionId, event.id) : null, () =>
    consoleApi.eventClip(sessionId, event.id),
  )
  const frame = clip.data ? pickThumbFrame(clip.data.frames, event.source === 'PHONE_CAM' ? 'PHONE_CAM' : 'PC_CAM') : null
  const img = useBlobUrl(frame ? ['clip', sessionId, event.id, frame.id] : null, () =>
    consoleApi.clipImageBlob(sessionId, event.id, frame!.id),
  )
  const label = clipCount > 0 ? `증거 구간 ${clipCount}장` : absent ? '증거 구간 없음' : '증거 구간 준비 중'
  return (
    <Tooltip label="증거 구간 보기" className="inline-flex shrink-0 self-start">
      <button
        ref={ref}
        type="button"
        onClick={onClip}
        aria-label={`${label} 보기`}
        className="w-24 shrink-0 overflow-hidden rounded-sm hover:ring-2 hover:ring-brand/40"
      >
        {img.url ? (
          <img src={img.url} alt="증거 구간 대표 사진" className="aspect-video w-full object-cover" />
        ) : (
          <span className="flex aspect-video w-full flex-col items-center justify-center gap-0.5 bg-panel-raised text-center text-[10px] leading-3 text-text-faint">
            <Film size={14} aria-hidden />
            {label}
          </span>
        )}
      </button>
    </Tooltip>
  )
}

function Snapshot({ sessionId, eventId }: { sessionId: number; eventId: number }) {
  const b = useBlobUrl(['snapshot', sessionId, eventId], () => consoleApi.snapshotBlob(sessionId, eventId))
  const cur = { url: b.url ?? undefined, error: b.error == null ? undefined : b.error instanceof Error ? b.error.message : String(b.error) }
  if (cur?.url) return <img src={cur.url} alt="감독 스냅샷" className="w-full rounded-md" />
  return (
    <span className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-md bg-panel-raised px-4 text-center text-[13px] text-text-muted">
      {cur?.error ? (
        <>
          <ImageOff size={28} aria-hidden /> 사진을 불러오지 못했습니다 ({cur.error})
        </>
      ) : (
        <>
          <Loader2 size={24} className="animate-spin text-brand" aria-hidden /> 사진을 불러오는 중
        </>
      )}
    </span>
  )
}
