import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, Loader2, Rocket, Trash2 } from 'lucide-react'
import { levelLabel } from '../../components/taskLevel'
import { ErrorState } from '../../components/ErrorState'
import { useConsoleCrumbs } from '../../components/consoleCrumbs'
import { Magnetic } from '../../components/fx'
import { taskFormatText } from '../../data/ticketModel'
import { originLinkOf } from '../../data/taskOrigin'
import { Button } from '../../components/ui'
import type { ConsoleTaskSummary } from '../../consoleApi'
import { deleteTask, setPublished, useTaskDetail, useTaskVariants } from '../../data/consoleTasks'
import { LANGUAGE_LABEL } from '../../lib/taskLanguages'
import type { TaskLanguage } from '../../api'
import { countChecks } from '../../data/taskGen'
import { useGenReport } from '../../data/taskReview'
import { checkBadge, madeAt, tabOf, trackOf, TRACK_LABEL } from '../../data/taskBoard'
import { ConfirmModal } from './common'
import { ConsoleHero, HeroSep, PillTabs } from './ConsoleHero'
import { fmtTime, useToast } from './format'
import { AiBadge, CheckBadge } from './task/badges'
import { PdfViewer } from './task/PdfViewer'
import { FilesTab, GenReportTab, OverviewTab, QuestionsTab } from './task/ReviewTabs'
import { HeroStatus } from './task/HeroStatus'
import { parseRequirements } from '../../data/requirements'

type Tab = 'overview' | 'files' | 'materials' | 'questions' | 'report'
const TAB_NAME: Record<Tab, string> = { overview: '개요', files: '파일', materials: '자료', questions: '문항', report: '자동 확인 결과' }

export default function ConsoleTaskEdit() {
  const { taskId } = useParams()
  const { detail, error, reload, setSummary } = useTaskDetail(taskId)
  useConsoleCrumbs(detail ? [detail.summary.title] : [])

  if (error) {
    return (
      <div className="flex flex-col items-center gap-4 px-8 py-24">
        <ErrorState message={error} onRetry={reload} />
        <Link to="/console/tasks" className="text-[14px] font-semibold text-brand hover:underline">
          과제 목록으로
        </Link>
      </div>
    )
  }
  if (!detail || !taskId) {
    return (
      <div className="flex flex-col gap-5 px-8 pt-6" aria-busy>
        <div className="h-[148px] animate-pulse rounded-xl border border-stage-line bg-panel" />
        <p className="flex items-center justify-center gap-2 py-16 text-[14px] text-text-muted">
          <Loader2 size={18} className="animate-spin text-brand" aria-hidden /> 과제를 불러오는 중
        </p>
      </div>
    )
  }
  return <Review key={taskId} code={taskId} detail={detail} setSummary={setSummary} />
}

function Review({
  code,
  detail,
  setSummary,
}: {
  code: string
  detail: NonNullable<ReturnType<typeof useTaskDetail>['detail']>
  setSummary: (s: ConsoleTaskSummary) => void
}) {
  const { summary: s, definition: d } = detail
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const [confirm, setConfirm] = useState<'publish' | 'hide' | 'delete' | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const track = trackOf(s)
  const formatText = taskFormatText(d)
  const tab = tabOf(s)
  const draft = tab === 'draft'
  const check = checkBadge(s)
  const report = useGenReport(code, check === 'fail')
  const counts = report.state === 'ready' ? countChecks(report.data.checks ?? []) : null
  const warnOnly = counts !== null && counts.fail === 0 && counts.warn > 0
  const checkFailed = check === 'fail' && !warnOnly

  const tabs: Tab[] = track === 'BIZ' ? ['overview', 'files', 'materials', 'questions', 'report'] : ['overview', 'files', 'report']
  const asked = params.get('tab') as Tab | null
  const cur: Tab = asked && tabs.includes(asked) ? asked : 'overview'
  // 언어 탭: 기준 과제 하나로 들어와 위쪽 탭으로 언어를 바꾼다. 파일 탭은 고른 언어판의 파일을 보여 준다
  const variants = useTaskVariants(track === 'DEV' ? s.id : undefined)
  const langs = variants && variants.length > 1 ? variants : null
  const askedLang = params.get('lang')
  const curVariant = langs?.find((v) => v.language === askedLang) ?? langs?.[0]
  const fileCode = curVariant?.id ?? code
  const baseId = variants?.[0]?.id
  useEffect(() => {
    // 언어판 주소로 들어와도 기준 과제 하나로 모아 보여 준다
    if (baseId && baseId !== s.id && variants) {
      const lang = variants.find((v) => v.id === s.id)?.language
      navigate(`/console/tasks/${encodeURIComponent(baseId)}?tab=files${lang ? `&lang=${lang}` : ''}`, { replace: true })
    }
  }, [baseId, s.id, variants, navigate])

  const change = async (open: boolean) => {
    setBusy(true)
    try {
      setSummary(await setPublished(s.id, open))
      toast.show(
        !open
          ? '숨겼어요. 검수 전으로 돌아갔어요'
          : s.usage === 'LIVE'
            ? '실전으로 올렸어요. 회차에서 고를 수 있어요'
            : '자가진단으로 올렸어요. 자가진단에 나와요',
      )
    } catch (e) {
      toast.show(e instanceof Error ? e.message : '바꾸지 못했어요')
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    setDeleteError(null)
    try {
      await deleteTask(s.id)
      navigate('/console/tasks', { replace: true })
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : '삭제하지 못했어요')
    } finally {
      setBusy(false)
    }
  }
  const canDelete = s.status === 'HIDDEN'

  const publishLabel = s.usage === 'LIVE' ? '실전으로 올리기' : '자가진단으로 올리기'

  return (
    <>
      <div className="flex flex-col gap-5 px-8 pt-8 pb-12">
        <ConsoleHero
          label="과제 요약"
          badge={
            (s.generated || check) && (
              <>
                {s.generated && <AiBadge />}
                {check && <CheckBadge result={check} />}
              </>
            )
          }
          centerStats
          title={s.title}
          meta={
            <>
              <span>{TRACK_LABEL[track]}</span>
              {formatText && (
                <>
                  <HeroSep />
                  <span data-testid="hero-format" className="font-semibold">
                    {formatText}
                  </span>
                </>
              )}
              {s.difficulty && (
                <>
                  <HeroSep />
                  <span>{levelLabel(s.difficulty)}</span>
                </>
              )}
              {madeAt(s) && (
                <>
                  <HeroSep />
                  <span>만든 날 {fmtTime(madeAt(s)!)}</span>
                </>
              )}
              {s.publishedAt && (
                <>
                  <HeroSep />
                  <span>공개 {fmtTime(s.publishedAt)}</span>
                </>
              )}
              {originLinkOf(s) && (
                <>
                  <HeroSep />
                  <Link to={originLinkOf(s)!.to} data-testid="origin-link" className="font-semibold underline-offset-4 hover:underline">
                    {originLinkOf(s)!.label}
                  </Link>
                </>
              )}
            </>
          }
          stats={[
            { label: 'MINUTES', value: s.minutes, unit: '분' },
            {
              label: 'REQUIREMENTS',
              value: ((r) =>
                r.features.length +
                r.examples.length +
                r.samples.length +
                r.tables.reduce((n, t) => n + t.rows.length, 0) +
                r.other.length)(parseRequirements(d.requirements)),
              unit: '개',
            },
          ]}
          actions={
            <div className="flex flex-col items-end gap-4">
              <div className="flex items-center gap-2">
                <span title={canDelete ? '과제 삭제' : '공개 중인 과제는 먼저 숨겨야 지울 수 있어요'} className="inline-flex">
                  <Button
                    variant="danger"
                    size="lg"
                    disabled={busy || !canDelete}
                    aria-describedby={canDelete ? undefined : 'delete-why'}
                    onClick={() => (setDeleteError(null), setConfirm('delete'))}
                    aria-label="삭제"
                    className="!h-10 w-10 justify-center rounded-full !px-0"
                  >
                    <Trash2 size={16} aria-hidden />
                  </Button>
                  {!canDelete && (
                    <span id="delete-why" className="sr-only">
                      공개 중인 과제는 먼저 숨겨야 지울 수 있어요
                    </span>
                  )}
                </span>
                <HeroStatus task={s} draft={draft} onChanged={setSummary} />
              </div>
              <div className="flex items-center justify-end gap-2">
                <a
                  href={`/console/tasks/${encodeURIComponent(s.id)}/preview`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-stage-line-strong px-5 text-[15px] font-semibold text-stage-text transition-colors hover:bg-white/10"
                >
                  <Eye size={16} aria-hidden /> 응시자로 보기
                </a>
                {s.status === 'HIDDEN' ? (
                  <Magnetic>
                    <Button
                      variant="primary"
                      size="lg"
                      disabled={busy}
                      onClick={() => (checkFailed ? setConfirm('publish') : void change(true))}
                      className="!h-10 w-[204px] justify-center rounded-full px-6"
                    >
                      <Rocket size={17} aria-hidden /> {publishLabel}
                    </Button>
                  </Magnetic>
                ) : (
                  <Button variant="danger" size="lg" disabled={busy} onClick={() => setConfirm('hide')} className="!h-10 rounded-full px-5">
                    <EyeOff size={16} aria-hidden /> 숨기기
                  </Button>
                )}
              </div>
            </div>
          }
        />

        <div className="flex min-w-0 flex-col gap-4">
          <PillTabs
            id="task-review-tabs"
            label="검수 탭"
            value={cur}
            onChange={(t) => setParams((p) => (p.set('tab', t), p), { replace: true })}
            tabs={tabs.map((t) => ({ value: t, label: TAB_NAME[t] }))}
          />
          {cur === 'files' && langs && curVariant && (
            <PillTabs
              id="task-language-tabs"
              label="언어"
              value={curVariant.language}
              onChange={(l: TaskLanguage) => setParams((p) => (p.set('lang', l), p), { replace: true })}
              tabs={langs.map((v) => ({ value: v.language, label: LANGUAGE_LABEL[v.language] }))}
            />
          )}
          <div key={`${cur}-${fileCode}`} className="step-in min-w-0">
            {cur === 'overview' && <OverviewTab definition={d} />}
            {cur === 'files' && <FilesTab code={fileCode} definition={d} />}
            {cur === 'materials' && <PdfViewer code={code} />}
            {cur === 'questions' && <QuestionsTab code={code} />}
            {cur === 'report' && <GenReportTab code={code} />}
          </div>
        </div>
      </div>

      {confirm === 'delete' && (
        <ConfirmModal
          title="이 과제를 삭제할까요?"
          danger
          confirm="삭제"
          disabled={busy}
          error={deleteError}
          onClose={() => (setConfirm(null), setDeleteError(null))}
          onConfirm={() => void remove()}
          body={
            <>
              <strong className="font-bold text-text">「{s.title}」</strong>
              <br />
              되돌릴 수 없어요. 문항·자료·PDF가 모두 지워져요.
              {langs && (
                <>
                  {' '}
                  {langs
                    .filter((v) => v.id !== s.id)
                    .map((v) => LANGUAGE_LABEL[v.language])
                    .join(', ')}{' '}
                  언어판도 함께 삭제돼요.
                </>
              )}
            </>
          }
        />
      )}
      {confirm === 'hide' && (
        <ConfirmModal
          title="이 과제를 숨길까요?"
          danger
          confirm="숨기기"
          disabled={busy}
          onClose={() => setConfirm(null)}
          onConfirm={() => {
            setConfirm(null)
            void change(false)
          }}
          body={
            <>
              「{s.title}」이 검수 전으로 돌아가 {s.usage === 'LIVE' ? '회차 만들기' : '자가진단 과제 목록'}에서 사라집니다. 지난 응시
              기록은 그대로 남아요.
            </>
          }
        />
      )}
      {confirm === 'publish' && (
        <ConfirmModal
          title="자동 확인에서 실패한 항목이 있어요"
          confirm={publishLabel}
          disabled={busy}
          onClose={() => setConfirm(null)}
          onConfirm={() => {
            setConfirm(null)
            void change(true)
          }}
          body={<>자동 확인 결과를 확인했나요? 그래도 {s.usage === 'LIVE' ? '실전' : '자가진단'}으로 올릴까요?</>}
        />
      )}
      {toast.node}
    </>
  )
}
