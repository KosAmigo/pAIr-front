import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Camera, Hammer, Loader2, Lock, Play, Save, X } from 'lucide-react'
import { CodeEditor } from '../components/CodeEditor'
import { FileSearch } from '../components/FileSearch'
import { clearDraft } from '../lib/draftStore'
import { mismatchNotice, stageFromStatus, submitBlockReason } from '../lib/attemptStage'
import { clearFollowUpDraft, followUpAnswersFor, loadFollowUpDraft, saveFollowUpDraft } from '../lib/followUpDraft'
import type { SearchHit } from '../lib/fileSearch'
import { cx } from '../components/cx'
import { Button, IconButton } from '../components/ui'
import { ActivityRail, type SidePanel } from '../components/ActivityRail'
import { ResizeHandle } from '../components/ResizeHandle'
import { useQuestions } from '../components/questions/useQuestions'
import { CoachTour } from '../components/CoachTour'
import { examGuideSteps } from '../components/examGuideSteps'
import { isJavaSource, javaSources, marksFor, type DefinitionTarget } from '../lib/liveDiagnostics'
import { api, ApiError, type AiLimits, type CompileDiagnostic, type Task, type TaskLanguage } from '../api'
import { AttemptPdf } from '../components/AttemptPdf'
import { CsvTable } from '../components/CsvTable'
import { isCsvPath, isMarkdownPath } from '../components/markdownPath'
import { MAX_ATTACH, removeAttachment, setPages } from '../lib/chatAttach'
import { EditModal } from '../components/EditProposal'
import { WarningModal } from '../anti-cheating'
import { proctorApi } from '../proctor/api/proctorApi.ts'
import NoticeBanner from '../proctor/react/NoticeBanner.tsx'
import { readLiveExam } from '../proctor/liveExam.ts'
import { useCredits } from '../data/credits'
import { consoleApi } from '../consoleApi'
import type { PreviewSource } from '../exam/usePreviewSource'
import { ExamHeader } from '../exam/components/ExamHeader'
import { SidePanel as SidePanelView } from '../exam/components/SidePanel'
import { ChatPanel } from '../exam/components/ChatPanel'
import { FollowUp } from '../exam/components/FollowUp'
import { useFollowUpQuestions } from '../exam/hooks/useFollowUpQuestions'
import { PromptList } from '../exam/components/PromptList'
import { LanguageSwitch } from '../exam/components/LanguageSwitch'
import { liveEntryQuery } from '../data/liveEntry'
import { queryKeys } from '../data/queryKeys'
import { liveTabs, nextUnsubmitted, type LiveTab } from '../exam/liveTasks'
import { ConfirmModal } from '../exam/components/ConfirmModal'
import { UnsavedAnswersModal } from '../exam/components/UnsavedAnswersModal'
import { DocChecks } from '../exam/components/DocChecks'
import { DeliverableHead } from '../exam/components/DeliverableHead'
import { deliverableOf, ticketOf } from '../data/ticketModel'
import { OutputCases } from '../exam/components/OutputCases'
import { parseOutputRun } from '../lib/outputCases'
import { CenterMessage } from '../exam/components/CenterMessage'
import { NewExam } from '../exam/components/NewExam'
import { buildTree } from '../exam/components/treeNodes'
import { OutputResizeHandle } from '../exam/components/OutputResizeHandle'
import { useOutputHeight, OUTPUT_DEFAULT } from '../exam/hooks/useOutputHeight'
import { RunCasesBar, type CaseChoice } from '../exam/components/RunCasesBar'
import { readOnlyPath, fileName, LANGUAGE_LABEL } from '../exam/format'
import { useChat } from '../exam/hooks/useChat'
import { useLiveGuard } from '../exam/hooks/useLiveGuard'
import { endLiveProctoring } from '../exam/endLiveProctoring'
import { useLiveDiagnostics } from '../exam/hooks/useLiveDiagnostics'
import { useEditor } from '../exam/hooks/useEditor'
import { useExamLoader, type LoadSinks } from '../exam/hooks/useExamLoader'
import { usePanelWidths, DEFAULT_WIDTHS, MIN_WIDTHS, RAIL_WIDTH, CENTER_MIN, maxPanelWidth } from '../exam/hooks/usePanelWidths'
export { NewExam }

// 카메라 감독은 실전 시험에서만 불러온다 (자가진단은 분석 모델을 내려받지 않는다)

const CamMonitor = lazy(() => import('../proctor/react/CamMonitor.tsx'))

const MarkdownBody = lazy(() => import('../components/MarkdownBody'))
const previewPdfUrl = async (code: string, path: string) => URL.createObjectURL(await consoleApi.materialFileBlob(code, path))

/** 언어 전환 실패 안내: 한 줄로, 이유는 서버 메시지의 앞부분만 */
function languageErrorText(e: { message?: string }): string {
  const reason = (e.message ?? '').split('\n')[0].trim()
  return reason
    ? `언어를 바꾸지 못했어요. ${reason.length > 60 ? `${reason.slice(0, 60)}…` : reason}`
    : '언어를 바꾸지 못했어요. 잠시 뒤 다시 시도해 주세요.'
}

export type RealExamPreview = { source: PreviewSource; banner: ReactNode; mode: 'self' | 'live' }

export default function RealExam({ preview }: { preview?: RealExamPreview } = {}) {
  // 마크다운은 기본이 '보기'. 편집으로 바꾼 파일만 여기에 담는다
  const [mdEditing, setMdEditing] = useState<Set<string>>(() => new Set())
  const params = useParams()
  const sessionId = preview ? preview.source.code : (params.sessionId ?? '')
  const navigate = useNavigate()
  const { refresh: refreshCredits } = useCredits()
  // 입장 링크로 시작한 실전 응시일 때만 값이 있다. 자가진단은 null → 감독을 전혀 켜지 않는다
  const [live] = useState(() => (preview ? null : readLiveExam(sessionId)))
  // 미리보기의 실전 모습: 실제 감독, 환경 점검, 요청은 켜지 않고 화면 자리만 보여 준다 (live 는 null 그대로)
  const liveLook = preview?.mode === 'live'
  const loadSinks = useRef<LoadSinks | null>(null)
  const { view, setView, loadError, stage, setStage, elapsed, materials } = useExamLoader(sessionId, navigate, loadSinks, preview?.source)
  const [side, setSide] = useState<SidePanel>('task')
  const [showOutput, setShowOutput] = useState(true)
  const [outputHeight, setOutputHeight] = useOutputHeight()
  const [showChat, setShowChat] = useState(true)
  const [widths, setWidth] = usePanelWidths()
  const sideKey = side === 'questions' ? 'questions' : 'side'
  const [run, setRun] = useState<{
    kind: 'build' | 'test'
    compiled: boolean
    lines: string[]
    passed?: number
    failed?: number
    diagnostics: CompileDiagnostic[]
  } | null>(null)
  const [busyTask, setBusyTask] = useState<'build' | 'test' | null>(null)
  const running = busyTask !== null
  // 서버가 혼잡하면 실행 요청이 순서를 기다린다(최대 60초). 오래 걸리면 멈춘 것이 아니라고 알려 준다
  const [runSlow, setRunSlow] = useState(false)
  useEffect(() => {
    if (!running) return
    const id = setTimeout(() => setRunSlow(true), 8000)
    return () => {
      clearTimeout(id)
      setRunSlow(false)
    }
  }, [running])
  const [confirm, setConfirm] = useState(false)
  /** 제출 직전 flush 뒤에도 서버에 못 보낸 문항 답 수(0이면 확인 창 없음) */
  const [unsavedLeft, setUnsavedLeft] = useState(0)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const flash = useCallback((msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 2000)
  }, [])
  const pdfInfo = useMemo(() => Object.fromEntries(materials.map((m) => [m.path, m])), [materials])
  const tree = useMemo(() => buildTree([...(view?.files ?? []), ...materials.map((m) => m.path)]), [view, materials])
  // cases/*.in 이 있으면 출력 비교형: 테스트 대신 입력마다 프로그램을 실행해 출력을 비교한다 (서버 OutputCases 와 같은 규칙)
  const outputTask = !!view?.files.some((p) => p.startsWith('cases/') && p.endsWith('.in'))
  const sampleCases = (view?.files ?? []).filter((p) => /^cases\/sample_\d+\.in$/.test(p)).map((p) => p.slice(6, -3))
  const [caseChoice, setCaseChoice] = useState<CaseChoice>('all')

  const {
    contents,
    setContents,
    dirty,
    setDirty,
    saveFailed,
    open,
    setOpen,
    active,
    setActive,
    reveal,
    setReveal,
    contentsRef,
    saveFiles,
    openFile,
    closeFile,
    edit,
    loadFile,
    editFile,
    searching,
    setSearching,
    searchLoading,
  } = useEditor({ sessionId, view, stage, pdfInfo, setActionError, flash, preview: !!preview })
  const liveDiagnostics = useLiveDiagnostics(sessionId, stage, contents, !preview)
  const [fuIndex, setFuIndex] = useState(0)
  // 후속 질문 답은 브라우저에도 보관한다(새로고침, 종료 시각의 전송 실패에도 쓴 답이 남게)
  const [fuDraft] = useState(() => loadFollowUpDraft(localStorage, sessionId))
  const [fuAnswers, setFuAnswersState] = useState<string[] | null>(null)
  const fuLatest = useRef<string[] | null>(fuDraft)
  const setFuAnswers = (a: string[]) => {
    fuLatest.current = a
    setFuAnswersState(a)
    saveFollowUpDraft(localStorage, sessionId, a)
  }
  const [refTab, setRefTab] = useState<'prompts' | 'file'>('prompts')
  const fu = useFollowUpQuestions(sessionId, stage === 'followup', view, !!preview)
  const qs = useQuestions(sessionId, stage !== 'solve', preview?.source.questions)
  const aiLimits: AiLimits = view?.aiLimits ?? { turns: 40, maxAttach: MAX_ATTACH, contextChars: 30000 }
  const hasQuestions = qs.questions.length > 0 || qs.load === 'error'
  // 종료 시각에는 파일뿐 아니라 쓰던 후속 질문 답도 서버에 보낸다(안 보내면 빈 답으로 채점된다)
  const flushAll = async () => {
    await saveFiles()
    const answers = fuLatest.current
    if (stage === 'followup' && answers?.length === fu.questions.length && answers.some((a) => a.trim() !== ''))
      await api.followUps(sessionId, answers)
  }
  const { antiCheating, linkExpired, needFullscreen, liveLeft } = useLiveGuard({ sessionId, live, view, navigate, flushSave: flushAll })
  const {
    turns,
    setTurns,
    streaming,
    chatBusy,
    chatError,
    chatErrorCode,
    editBusy,
    attached,
    updateAttached,
    viewing,
    setViewing,
    viewingEdit,
    attach,
    attachFor,
    sendChat,
    decideEdit,
  } = useChat({
    sessionId,
    live,
    maxAttach: aiLimits.maxAttach,
    pdfInfo,
    dirty,
    saveFiles,
    setContents,
    setDirty,
    setOpen,
    setActive,
    setView,
    refreshCredits,
    flash,
  })
  // 레이아웃 effect: 일반 effect 로 두면 useExamLoader 의 미리보기 effect(위에서 먼저 선언됨)가 이 값을 채우기 전에 돌아 열 파일이 비어 보인다
  useLayoutEffect(() => {
    loadSinks.current = { setTurns, setContents, setDirty, setOpen, setActive }
  })
  const [tourOpen, setTourOpen] = useState(false)
  const queryClient = useQueryClient()
  // 실전 과제가 2개 이상이면 과제 탭을 그리고, 과제별 제출 상태(✓)를 서버에서 읽는다
  const multiTask = !!live && Object.keys(live.attempts).length > 1
  const entry = useQuery({ ...liveEntryQuery(live?.invite ?? ''), enabled: multiTask })
  const tabs = live && multiTask ? liveTabs(live, entry.data?.tasks, sessionId) : undefined
  const doneUrl = live ? `/exam/${sessionId}/submitted` : `/report/${sessionId}`

  if (loadError) return <CenterMessage text="" error={loadError} />
  if (!view) return <CenterMessage text="응시 화면을 불러오고 있습니다" />

  const task = view.task as Task & { requiredHeadings?: string[] }
  const isReadOnly = (path: string) => readOnlyPath(path) || !!view.readOnlyFiles?.includes(path)
  const dev = task.type === 'dev'
  // 실전은 서버 기준 종료 시각까지, 자가진단은 과제 제한 시간에서 지난 시간을 뺀다
  const left = liveLeft ?? task.minutes * 60 - elapsed
  const locked = stage === 'followup'
  const fuList = fuAnswers ?? followUpAnswersFor(fuDraft, fu.questions.length)
  const submitBlock = submitBlockReason({ running, chatBusy, editBusy, busy })
  const showPrompts = locked && refTab === 'prompts'
  const tone = locked ? 'text-text' : left <= 180 ? 'text-alert' : left <= 600 ? 'text-caution' : 'text-text'
  const isDoc = !dev && active === task.editableFile
  const deliverable = dev ? null : deliverableOf(task)

  /** 편집기 도우미(자동 완성·정의로 이동)가 서버에 보낼 화면의 저장 전 내용 */
  const editorHelp = {
    complete: async (path: string, offset: number) =>
      isJavaSource(path) && !preview ? (await api.complete(sessionId, javaSources(contentsRef.current), path, offset)).items : [],
    definition: async (path: string, offset: number) =>
      isJavaSource(path) && !preview ? (await api.definition(sessionId, javaSources(contentsRef.current), path, offset)).definition : null,
    goto: async (t: DefinitionTarget) => {
      await openFile(t.file)
      setRefTab('file')
      setReveal({ path: t.file, line: t.line, column: t.column, nonce: Date.now() })
    },
  }
  const pickSearchHit = async (hit: SearchHit) => {
    setSearching(false)
    await openFile(hit.path)
    setRefTab('file')
    if (hit.line) setReveal({ path: hit.path, line: hit.line, column: hit.column ?? 1, nonce: Date.now() })
  }
  const doRun = async (kind: 'build' | 'test') => {
    if (busy) return // 제출 중에는 실행을 새로 보내지 않는다
    setBusyTask(kind)
    setActionError(null)
    setShowOutput(true)
    try {
      await saveFiles()
      if (kind === 'build') {
        const r = await api.build(sessionId)
        setRun({ kind, compiled: r.compiled, lines: r.lines, diagnostics: r.diagnostics })
      } else {
        const r = await api.run(sessionId, outputTask && caseChoice !== 'all' ? [caseChoice] : undefined)
        setRun({ kind, compiled: r.compiled, lines: r.lines, passed: r.passed, failed: r.failed, diagnostics: r.diagnostics ?? [] })
      }
    } catch (e) {
      setActionError((e as ApiError).message)
    } finally {
      setBusyTask(null)
    }
  }
  const activeDiagnostics = marksFor(active, liveDiagnostics, run?.diagnostics)

  /** force: 문항 답을 다 못 보냈어도 그대로 제출한다("그래도 제출") */
  /**
   * 서버의 응시 상태를 다시 읽어 화면 단계를 맞춘다. 제출이나 후속 질문 요청이 실패했을 때 쓴다
   * (서버에서는 이미 제출됐는데 응답만 끊긴 경우, 서버 상태가 되돌아간 경우). 응시자에게 보일 안내를 돌려준다.
   */
  const resyncWithServer = async (): Promise<string | null> => {
    try {
      const v = await api.attempt(sessionId)
      const synced = stageFromStatus(v.attempt.status)
      if (synced?.kind === 'done') {
        navigate(doneUrl, { replace: true })
        return null
      }
      const notice = mismatchNotice(stage, synced)
      if (synced?.kind === 'stage') setStage(synced.stage)
      return notice
    } catch {
      return null // 다시 읽지 못하면 원래 오류를 그대로 보인다
    }
  }

  const doSubmit = async (force = false) => {
    if (submitBlock) {
      setConfirm(false)
      setActionError(`${submitBlock}.`)
      return
    }
    setBusy(true)
    setActionError(null)
    setUnsavedLeft(0)
    try {
      await saveFiles()
      const left = await qs.flush()
      if (left > 0 && !force) {
        setConfirm(false)
        setUnsavedLeft(left)
        return
      }
      await api.submit(sessionId)
      clearDraft(localStorage, sessionId)
      qs.clearDraft()
      setConfirm(false)
      setStage('followup')
    } catch (e) {
      const notice = await resyncWithServer()
      setActionError(notice ?? (e as ApiError).message)
      setConfirm(false)
    } finally {
      setBusy(false)
    }
  }

  const goTab = (t: LiveTab) => {
    if (t.current || t.submitted || busy || running) return
    navigate(`/exam/${t.attemptId}?mode=live`)
  }

  /** 언어를 바꾼 뒤: 서버가 초기화한 파일을 다시 불러 편집기를 처음 상태로 되돌린다 */
  const switchLanguage = async (language: TaskLanguage) => {
    setActionError(null)
    try {
      setDirty(new Set())
      await api.changeLanguage(sessionId, language)
      const v = await api.attempt(sessionId)
      const first = v.files.includes(v.task.openFile) ? v.task.openFile : v.files[0]
      const c = await api.file(sessionId, first)
      setView(v)
      setContents({ [first]: c.content })
      setOpen([first])
      setActive(first)
      setRun(null)
      flash(`${LANGUAGE_LABEL[language]}로 바꿨습니다`)
    } catch (e) {
      setActionError(languageErrorText(e as ApiError))
    }
  }

  const doFollowUps = async (answers: string[]) => {
    setBusy(true)
    setActionError(null)
    try {
      await api.followUps(sessionId, answers)
      clearFollowUpDraft(localStorage, sessionId)
      if (live) {
        // 이 과제만 회차에 제출 기록(과제별 제출). 실패해도 종료 시각에 서버가 대신 제출하므로 화면은 넘어간다
        const taskId = Object.keys(live.attempts).find((t) => live.attempts[t] === sessionId)
        const info = taskId ? await proctorApi.submitTask(live.invite, taskId).catch(() => undefined) : undefined
        if (info) queryClient.setQueryData(queryKeys.liveEntry(live.invite), info)
        // 안 낸 과제가 남았으면 다음 과제로. 이 과제는 방금 냈으므로 제출로 친다
        const after = liveTabs(live, info?.tasks ?? entry.data?.tasks, sessionId).map((t) => (t.current ? { ...t, submitted: true } : t))
        const next = nextUnsubmitted(after)
        if (next) {
          setBusy(false)
          navigate(`/exam/${next.attemptId}?mode=live`)
          return
        }
        await endLiveProctoring()
      }
      await antiCheating.finish()
      navigate(doneUrl)
    } catch (e) {
      const notice = await resyncWithServer()
      setActionError(notice ?? (e as ApiError).message)
      setBusy(false)
    }
  }

  return (
    <div className="focus-stage fade-in flex h-full flex-col overflow-hidden bg-bg">
      {preview ? preview.banner : <NoticeBanner invite={live?.invite} />}
      <ExamHeader
        task={task}
        live={live}
        left={left}
        locked={locked}
        tone={tone}
        antiCheating={antiCheating}
        setActionError={setActionError}
        setTourOpen={setTourOpen}
        setConfirm={setConfirm}
        tabs={tabs}
        onTab={goTab}
        preview={!!preview}
        liveLook={liveLook}
        submitBlock={submitBlock}
      />

      {saveFailed && (
        <div
          role="status"
          className="flex shrink-0 items-center gap-2 border-b border-caution/40 bg-caution/10 px-4 py-2 text-[14px] text-caution"
        >
          저장하지 못했습니다. 작성한 내용은 이 브라우저에 보관 중이고, 연결되면 자동으로 다시 저장합니다.
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex shrink-0 items-center gap-3 border-b border-alert/40 bg-alert/10 px-4 py-2 text-[14px] text-alert"
        >
          {actionError}
          <IconButton label="닫기" className="ml-auto" onClick={() => setActionError(null)}>
            <X size={16} aria-hidden />
          </IconButton>
        </div>
      )}

      <div
        className="grid min-h-0 flex-1"
        // 창이 좁아지면 양옆 칸이 최소 폭까지 먼저 줄고, 가운데 칸은 CENTER_MIN 을 지킨다
        style={{
          gridTemplateColumns: [
            `${RAIL_WIDTH}px`,
            side && `minmax(${MIN_WIDTHS[sideKey]}px, ${widths[sideKey]}px)`,
            `minmax(${CENTER_MIN}px, 1fr)`,
            showChat && `minmax(${MIN_WIDTHS.chat}px, ${widths.chat}px)`,
            (liveLook || (live?.proctoring && live.serverVision)) && 'auto', // 카메라 감독 열 (서버 추론 회차만. 끈 회차는 카메라 없이 브라우저 이벤트만)
          ]
            .filter(Boolean)
            .join(' '),
        }}
      >
        <ActivityRail
          side={side}
          onSide={setSide}
          showOutput={showOutput}
          onToggleOutput={() => setShowOutput((v) => !v)}
          outputLabel={dev ? '실행 결과' : '체크리스트'}
          showChat={showChat}
          onToggleChat={() => setShowChat((v) => !v)}
          questions={hasQuestions ? { answered: qs.answered, total: qs.questions.length } : undefined}
          memo={dev && !!ticketOf(task) && task.requirements.length > 0}
        />
        {side && (
          <SidePanelView
            side={side}
            widths={widths}
            sideKey={sideKey}
            setWidth={setWidth}
            task={task}
            dev={dev}
            hasQuestions={hasQuestions}
            qs={qs}
            setSide={setSide}
            tree={tree}
            active={active}
            openFile={openFile}
            locked={locked}
            setRefTab={setRefTab}
            attachFor={attachFor}
            attach={attach}
            flash={flash}
            sessionId={sessionId}
            files={view.files}
          />
        )}

        <div className="flex min-h-0 min-w-0 flex-col" data-tour="editor">
          <>
            <div className="flex h-10 shrink-0 items-stretch border-b border-line bg-panel">
              <div className="flex min-w-0 flex-1 items-stretch overflow-x-auto" role="tablist" aria-label="열린 파일">
                {locked && (
                  <button
                    role="tab"
                    type="button"
                    aria-selected={showPrompts}
                    onClick={() => setRefTab('prompts')}
                    className={cx(
                      'relative flex shrink-0 items-center border-r border-line px-3 text-[14px]',
                      showPrompts ? 'bg-panel-sunken text-text' : 'text-text-muted hover:text-text',
                    )}
                  >
                    {showPrompts && <span className="absolute inset-x-0 top-0 h-0.5 bg-brand" aria-hidden />}내 질문{' '}
                    <span className="tnum ml-1.5 font-mono text-[12px] text-text-faint">
                      {turns.filter((t) => t.role === 'user').length}
                    </span>
                  </button>
                )}
                {open.map((f) => (
                  <div
                    key={f}
                    className={cx(
                      'group relative flex shrink-0 items-center gap-1 border-r border-line pr-1 pl-3',
                      active === f && !showPrompts ? 'bg-panel-sunken text-text' : 'text-text-muted hover:text-text',
                      locked && 'pr-3',
                    )}
                  >
                    {active === f && !showPrompts && <span className="absolute inset-x-0 top-0 h-0.5 bg-brand" aria-hidden />}
                    <button
                      role="tab"
                      aria-selected={active === f && !showPrompts}
                      type="button"
                      onClick={() => {
                        setActive(f)
                        setRefTab('file')
                      }}
                      className="font-mono text-[14px]"
                      title={f}
                    >
                      {fileName(f)}
                      {dirty.has(f) && <span className="ml-1 text-caution">●</span>}
                    </button>
                    {!locked && (
                      <button
                        type="button"
                        aria-label={`${fileName(f)} 닫기`}
                        onClick={() => closeFile(f)}
                        className="inline-flex size-6 items-center justify-center rounded-sm text-text-faint hover:bg-panel-raised hover:text-text"
                      >
                        <X size={14} aria-hidden />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {(locked || preview || isReadOnly(active)) && (
                <span className="flex items-center gap-1 px-3 font-mono text-[12px] text-text-faint">
                  <Lock size={12} aria-hidden /> READ ONLY
                </span>
              )}
              {/* 언어 전환은 과제 파일 전체를 바꾸므로 실행 버튼 옆이 아니라 파일 탭 막대에 둔다 */}
              {dev && !locked && live && !preview && view.language && (view.languages?.length ?? 0) > 1 && (
                <div className="flex shrink-0 items-center px-2">
                  <LanguageSwitch current={view.language} languages={view.languages ?? []} disabled={running} onChange={switchLanguage} />
                </div>
              )}
            </div>

            {isDoc && !showPrompts && deliverable && <DeliverableHead deliverable={deliverable} />}
            {active && !showPrompts && !pdfInfo[active] && isMarkdownPath(active) && (
              <div
                className="flex shrink-0 items-center gap-1 border-b border-line bg-panel px-3 py-1.5"
                role="group"
                aria-label="마크다운 보기 방식"
              >
                {(['view', 'edit'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={mdEditing.has(active) === (m === 'edit')}
                    onClick={() =>
                      setMdEditing((prev) => {
                        const next = new Set(prev)
                        if (m === 'edit') next.add(active)
                        else next.delete(active)
                        return next
                      })
                    }
                    className={cx(
                      'cursor-pointer rounded-md px-3 py-1 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-brand',
                      mdEditing.has(active) === (m === 'edit')
                        ? 'bg-brand-dim text-brand'
                        : 'text-text-muted hover:bg-panel-raised hover:text-text',
                    )}
                  >
                    {m === 'view' ? '보기' : '편집'}
                  </button>
                ))}
              </div>
            )}
            <div className="min-h-0 flex-1">
              {showPrompts ? (
                <PromptList
                  turns={turns}
                  onInsert={(ref) => setFuAnswers(fuList.map((a, j) => (j === fuIndex ? (a && !/\s$/.test(a) ? a + ' ' : a) + ref : a)))}
                />
              ) : active && pdfInfo[active] ? (
                <AttemptPdf key={active} attemptId={sessionId} path={active} load={preview ? previewPdfUrl : undefined} />
              ) : active && isCsvPath(active) ? (
                <CsvTable text={contents[active] ?? ''} />
              ) : active && isMarkdownPath(active) && !mdEditing.has(active) ? (
                <div className="h-full overflow-auto bg-panel-sunken px-12 py-8" data-testid="exam-md-view">
                  <Suspense fallback={<p className="text-[15px] text-text-muted">문서를 불러오는 중이에요.</p>}>
                    <MarkdownBody source={contents[active] ?? ''} />
                  </Suspense>
                </div>
              ) : active && !isDoc ? (
                <CodeEditor
                  path={active}
                  value={contents[active] ?? ''}
                  readOnly={locked || !!preview || isReadOnly(active)}
                  onChange={edit}
                  diagnostics={activeDiagnostics}
                  onComplete={editorHelp.complete}
                  onDefinition={editorHelp.definition}
                  onGoto={(t) => void editorHelp.goto(t)}
                  reveal={reveal && reveal.path === active ? reveal : undefined}
                />
              ) : active ? (
                <textarea
                  aria-label={`${active} 편집기`}
                  value={contents[active] ?? ''}
                  readOnly={locked || !!preview || isReadOnly(active)}
                  spellCheck={false}
                  onChange={(e) => edit(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Tab' && !isReadOnly(active)) {
                      e.preventDefault()
                      const el = e.currentTarget
                      const { selectionStart: s, selectionEnd: en, value } = el
                      edit(value.slice(0, s) + '    ' + value.slice(en))
                      requestAnimationFrame(() => el.setSelectionRange(s + 4, s + 4))
                    }
                  }}
                  className={cx(
                    'block h-full w-full resize-none bg-panel-sunken text-text outline-none',
                    isDoc ? 'px-12 py-8 font-sans text-body' : 'px-4 py-3 font-mono text-code whitespace-pre',
                    isReadOnly(active) && 'text-text-muted',
                  )}
                />
              ) : (
                <div className="flex h-full items-center justify-center bg-panel-sunken text-[15px] text-text-muted">
                  파일 탐색기에서 파일을 여세요
                </div>
              )}
            </div>

            {locked ? (
              <div className="h-[48%] min-h-[300px] shrink-0 border-t border-line">
                <FollowUp
                  questions={fu.questions}
                  meta={fu.meta}
                  loading={fu.loading}
                  i={fuIndex}
                  onIndex={setFuIndex}
                  answers={fuList}
                  onAnswers={setFuAnswers}
                  busy={busy}
                  error={actionError}
                  onDone={(a) => void doFollowUps(a)}
                />
              </div>
            ) : (
              <section
                className={cx('relative flex shrink-0 flex-col border-t border-line bg-panel', !showOutput && 'h-10')}
                style={showOutput ? { height: outputHeight } : undefined}
              >
                {showOutput && (
                  <OutputResizeHandle value={outputHeight} onResize={setOutputHeight} onReset={() => setOutputHeight(OUTPUT_DEFAULT)} />
                )}
                <header className={cx('flex h-10 shrink-0 items-center gap-3 px-4', showOutput && 'border-b border-line')}>
                  <span className="label">{dev ? 'OUTPUT' : 'CHECK'}</span>
                  {dev && run && (
                    <span
                      className={cx(
                        'font-mono text-[13px]',
                        run.compiled && (run.kind === 'build' || run.failed === 0) ? 'text-signal' : 'text-alert',
                      )}
                    >
                      {!run.compiled
                        ? `build failed, ${run.diagnostics.filter((d) => d.severity === 'error').length} errors`
                        : run.kind === 'build'
                          ? 'build successful'
                          : outputTask
                            ? `예시 ${run.passed}개 일치, ${run.failed}개 불일치`
                            : `${run.passed} passed, ${run.failed} failed`}
                    </span>
                  )}
                  {dev && (
                    <div className="ml-auto flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void doRun('build')}
                        disabled={running || !!preview}
                        title={preview ? '미리보기' : '컴파일만 합니다'}
                      >
                        {busyTask === 'build' ? (
                          <Loader2 size={16} className="animate-spin" aria-hidden />
                        ) : (
                          <Hammer size={16} aria-hidden />
                        )}{' '}
                        빌드
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => void doRun('test')}
                        disabled={running || !!preview}
                        title={
                          preview
                            ? '미리보기'
                            : outputTask
                              ? '컴파일하고 cases 폴더의 입력마다 실행해 출력을 비교합니다'
                              : '컴파일하고 test 폴더의 JUnit 테스트를 실행합니다'
                        }
                      >
                        {busyTask === 'test' ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Play size={16} aria-hidden />}{' '}
                        {outputTask ? '실행' : '테스트 실행'}
                      </Button>
                      {outputTask && !preview && (
                        <RunCasesBar
                          samples={sampleCases}
                          choice={caseChoice}
                          onChoice={(c) => {
                            setCaseChoice(c)
                            if (c === 'my_1') void loadFile('cases/my_1.in').catch((e: ApiError) => setActionError(e.message))
                          }}
                          myInput={contents['cases/my_1.in'] ?? ''}
                          onMyInput={(v) => editFile('cases/my_1.in', v)}
                          onCopy={(n) =>
                            void loadFile(`cases/${n}.in`)
                              .then((v) => editFile('cases/my_1.in', v))
                              .catch((e: ApiError) => setActionError(e.message))
                          }
                          disabled={running}
                        />
                      )}
                    </div>
                  )}
                </header>
                {showOutput && (
                  <div className="min-h-0 flex-1 overflow-auto bg-panel-sunken p-4 font-mono text-code">
                    {!dev ? (
                      <DocChecks task={task} doc={contents[task.editableFile ?? ''] ?? ''} />
                    ) : running ? (
                      <span className="text-text-faint">
                        {busyTask === 'build'
                          ? '$ 컴파일하고 있습니다...'
                          : outputTask
                            ? '$ 컴파일하고 실행하고 있습니다...'
                            : '$ 컴파일하고 테스트를 실행하고 있습니다...'}
                        {runSlow && (
                          <span className="block text-text-faint">
                            서버가 혼잡해 순서를 기다리는 중일 수 있습니다. 잠시만 기다려 주세요.
                          </span>
                        )}
                      </span>
                    ) : run && outputTask && run.kind === 'test' && parseOutputRun(run.lines).cases.length > 0 ? (
                      <OutputCases lines={run.lines} />
                    ) : run ? (
                      run.lines.map((l, i) => {
                        const m = /^\[(ERROR|WARNING)\] (\S+\.java):(\d+)/.exec(l)
                        return m ? (
                          <button
                            key={i}
                            type="button"
                            onClick={() => void openFile(m[2])}
                            title={`${m[2]} ${m[3]}번째 줄 열기`}
                            className={cx(
                              'block w-full text-left whitespace-pre-wrap hover:underline',
                              m[1] === 'ERROR' ? 'text-alert' : 'text-caution',
                            )}
                          >
                            {l}
                          </button>
                        ) : (
                          <div
                            key={i}
                            className={cx(
                              'whitespace-pre-wrap',
                              l.startsWith('$') && 'text-text-faint',
                              /\[OK\]|tests successful|^── .*: 일치$/.test(l) && 'text-signal',
                              /\[X\]|\[ERROR\]|\[TIMEOUT\]|FAILED|tests failed\s*\]|^── .*: 불일치/.test(l) &&
                                !/\b0 tests failed/.test(l) &&
                                'text-alert',
                            )}
                          >
                            {l}
                          </div>
                        )
                      })
                    ) : (
                      <span className="text-text-faint">
                        {outputTask
                          ? '$ 빌드는 컴파일만, 실행은 cases 폴더의 입력마다 출력을 보여 줍니다. cases/my_1.in 에 직접 확인할 입력을 넣을 수 있습니다'
                          : '$ 빌드는 컴파일만, 테스트 실행은 컴파일 후 test 폴더의 테스트까지 돌립니다'}
                      </span>
                    )}
                  </div>
                )}
              </section>
            )}
          </>
        </div>

        {showChat && (
          <div className="relative min-h-0 min-w-0" data-tour="chat">
            <ResizeHandle
              label="AI 채팅 창 크기 조절"
              edge="left"
              value={widths.chat}
              min={MIN_WIDTHS.chat}
              maxWidth={maxPanelWidth}
              onResize={(w) => setWidth('chat', w)}
              onReset={() => setWidth('chat', DEFAULT_WIDTHS.chat)}
            />
            <div className="absolute inset-0 flex">
              <div className="flex min-w-0 flex-1 flex-col">
                <ChatPanel
                  turns={turns}
                  streaming={streaming}
                  disabled={locked}
                  busy={chatBusy}
                  error={chatError}
                  errorCode={chatErrorCode}
                  onSend={sendChat}
                  model={view.attempt.model}
                  maxChars={view.chatMaxChars ?? 1000}
                  limits={aiLimits}
                  editBusy={editBusy}
                  onEdit={(t, e, a) => void decideEdit(t, e, a)}
                  onViewEdit={(t, e) => setViewing({ turn: t, index: e.index })}
                  attachments={attached}
                  materialPages={Object.fromEntries(materials.map((m) => [m.path, m.pages]))}
                  showCost={!live && !preview}
                  preview={!!preview}
                  onAttach={attach}
                  onDetach={(r) => updateAttached((l) => removeAttachment(l, r))}
                  onPages={(path, pages) => updateAttached((l) => setPages(l, path, pages))}
                />
              </div>
            </div>
            {locked && (
              <div className="absolute top-12 right-4 flex items-center gap-1.5 rounded-sm bg-panel-raised px-2 py-1 font-mono text-[12px] text-text-muted">
                <Lock size={14} aria-hidden /> READ ONLY
              </div>
            )}
          </div>
        )}

        {/* 카메라 감독: 응시 UI 와 겹치지 않게 맨 오른쪽 전용 열 */}
        {live?.proctoring && live.serverVision && (
          <Suspense fallback={<aside className="w-12 border-l border-line bg-panel" aria-hidden />}>
            <CamMonitor live={live} />
          </Suspense>
        )}
        {liveLook && (
          <aside
            aria-label="카메라 감독 자리"
            data-testid="preview-cam-slot"
            className="flex w-40 flex-col items-center justify-center gap-2 border-l border-line bg-panel px-3 text-center text-[13px] font-semibold text-text-muted"
          >
            <Camera size={20} aria-hidden />
            카메라 감독 자리
            <span className="text-[12px] font-normal text-text-faint">미리보기에서는 카메라를 켜지 않아요</span>
          </aside>
        )}
      </div>

      {searching && (
        <FileSearch
          paths={[...view.files, ...materials.map((m) => m.path)]}
          contents={contents}
          loading={searchLoading}
          onPick={(h) => void pickSearchHit(h)}
          onClose={() => setSearching(false)}
        />
      )}
      {tourOpen && (
        <CoachTour
          steps={examGuideSteps({
            proctoring: liveLook || Boolean(live?.proctoring),
            camera: liveLook || Boolean(live?.proctoring && live.serverVision),
            viaLink: liveLook || live !== null,
          })}
          storageKey="exam-guide-v3"
          onClose={() => setTourOpen(false)}
        />
      )}
      {linkExpired && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="입장 링크 만료"
          className="fixed inset-0 z-[95] flex items-center justify-center bg-bg/95 p-4"
        >
          <section className="w-full max-w-[460px] rounded-lg border border-alert/50 bg-panel p-6 text-center shadow-modal">
            <h2 className="text-h2 font-semibold">입장 링크가 만료되었습니다</h2>
            <p className="mt-2 text-[15px] leading-6 break-keep text-text-muted">
              연결이 끊긴 채로 유예 시간(5분)을 넘겨 이 시험 링크가 만료되었습니다. 이 기록은 감독 기록에 남았습니다. 기업 담당자에게 문의해
              주세요. 담당자가 링크를 되살리면 같은 링크로 다시 들어와 남은 시간 동안 이어서 풀 수 있습니다.
            </p>
            <Button variant="primary" className="mt-5" onClick={() => navigate('/')}>
              나가기
            </Button>
          </section>
        </div>
      )}
      {needFullscreen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="전체 화면 필요"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-bg/90 p-4 backdrop-blur-sm"
        >
          <section className="w-full max-w-[440px] rounded-lg border border-line bg-panel p-6 text-center shadow-modal">
            <h2 className="text-h2 font-semibold">전체 화면으로 시험을 진행합니다</h2>
            <p className="mt-2 text-[15px] leading-6 text-text-muted">
              시험 중에는 다른 창으로 이동할 수 없고, 이동 시도(Alt+Tab, Win 키 등)는 기록됩니다.
            </p>
            <Button
              variant="primary"
              className="mt-5"
              onClick={() =>
                void antiCheating
                  .requestFullscreen()
                  .catch(() => setActionError('전체 화면으로 전환할 수 없습니다. 브라우저 설정을 확인해 주세요.'))
              }
            >
              전체 화면 시작
            </Button>
          </section>
        </div>
      )}
      <WarningModal violation={antiCheating.warning} count={antiCheating.count} onClose={antiCheating.dismissWarning} />
      {confirm && <ConfirmModal busy={busy} blocked={!!submitBlock} onCancel={() => setConfirm(false)} onConfirm={() => void doSubmit()} />}
      {unsavedLeft > 0 && (
        <UnsavedAnswersModal
          count={unsavedLeft}
          busy={busy}
          onRetry={() => void doSubmit()}
          onSubmitAnyway={() => void doSubmit(true)}
          onClose={() => setUnsavedLeft(0)}
        />
      )}
      {viewing && viewingEdit && (
        <EditModal
          edit={viewingEdit}
          turn={viewing.turn}
          busy={editBusy}
          disabled={locked}
          onAction={(a) => void decideEdit(viewing.turn, viewingEdit, a)}
          onClose={() => setViewing(null)}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fade-in fixed bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-md border border-line bg-panel-raised px-4 py-2 text-[14px] shadow-modal"
        >
          <Save size={16} className="text-signal" aria-hidden />
          {toast}
        </div>
      )}
    </div>
  )
}
