// 추론 서버 켜기·끄기 (ADMIN): 카메라 감독을 맡는 GPU 서버(RunPod)를 버튼으로 켜고 끈다.
// 보여 주는 것은 상태, 켜진 시간·요금·GPU 이름, 시험 중인 응시자 수 세 가지뿐이다 (GET/POST /api/admin/vision-server).
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Mail, Power, PowerOff, Server } from 'lucide-react'
import { cx } from '../../components/cx'
import { ErrorState } from '../../components/ErrorState'
import { PageHeader } from '../../components/SelfShell'
import { Button, Panel } from '../../components/ui'
import { errorMessage, queryKeys } from '../../data/queryKeys'
import { visionServerApi, visionServerQuery, visionServerRequestsApi, visionServerRequestsQuery } from '../../data/visionServer'
import { fmtTime, useNow } from './format'
import {
  STATE_LABEL,
  activeParticipantsFrom,
  activeParticipantsWarning,
  autoStopNotice,
  canStart,
  canStop,
  formatUptime,
  formatUsd,
  noticeBlockedReason,
  noticeStatusText,
  requestDeadline,
  sortRequests,
  type DeadlineLevel,
  type VisionServerRequest,
  type VisionServerState,
  type VisionServerStatus,
} from './visionServerView'

const BADGE: Record<VisionServerState, string> = {
  OFF: 'bg-panel-raised text-text-muted',
  STARTING: 'bg-brand-dim text-brand',
  READY: 'bg-signal-dim text-signal',
  STOPPING: 'bg-brand-dim text-brand',
  ERROR: 'bg-alert/10 text-alert',
}

export default function ConsoleVisionServer() {
  const qc = useQueryClient()
  const q = useQuery(visionServerQuery())
  const [warnCount, setWarnCount] = useState<number | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const apply = (s: VisionServerStatus) => {
    setActionError(null)
    qc.setQueryData(queryKeys.visionServer, s)
  }
  const start = useMutation({ mutationFn: visionServerApi.start, onSuccess: apply, onError: (e) => setActionError(errorMessage(e)) })
  const stop = useMutation({
    mutationFn: (force: boolean) => visionServerApi.stop(force),
    onSuccess: (s) => {
      setWarnCount(null)
      apply(s)
    },
    onError: (e) => {
      const n = activeParticipantsFrom(e)
      if (n != null) setWarnCount(n)
      else setActionError(errorMessage(e))
    },
  })

  const s = q.data
  const busy = start.isPending || stop.isPending
  return (
    <>
      <PageHeader label="VISION" title="추론 서버" />
      <div className="flex flex-col gap-6 p-4 md:p-8">
        {q.error && !s ? (
          <ErrorState message={errorMessage(q.error) ?? '추론 서버 상태를 불러오지 못했습니다.'} onRetry={() => void q.refetch()} />
        ) : !s ? (
          <p className="flex items-center gap-2 py-10 text-text-muted">
            <Loader2 size={18} className="animate-spin" aria-hidden /> 불러오는 중
          </p>
        ) : (
          <Body
            s={s}
            updatedAt={q.dataUpdatedAt}
            busy={busy}
            onStart={() => start.mutate()}
            onStop={() => stop.mutate(false)}
            actionError={actionError}
          />
        )}
        <RequestList serverState={s?.state} />
      </div>
      {warnCount != null && (
        <ForceStopDialog
          count={warnCount}
          pending={stop.isPending}
          onCancel={() => setWarnCount(null)}
          onConfirm={() => stop.mutate(true)}
        />
      )}
    </>
  )
}

function Body({
  s,
  updatedAt,
  busy,
  onStart,
  onStop,
  actionError,
}: {
  s: VisionServerStatus
  updatedAt: number
  busy: boolean
  onStart: () => void
  onStop: () => void
  actionError: string | null
}) {
  const transitioning = s.state === 'STARTING' || s.state === 'STOPPING'
  const notice = autoStopNotice(s)
  // 서버 상태는 30초마다 받아 오므로, 받아 온 값에 흐른 시간을 더해 1초마다 올라가게 한다(받을 때마다 서버 값으로 다시 맞춘다)
  const now = useNow(1000)
  const uptimeSeconds = s.uptimeSeconds + Math.max(0, (now - updatedAt) / 1000)
  return (
    <Panel label="INFERENCE SERVER" title="카메라 감독 추론 서버" reveal bodyClassName="flex flex-col gap-5 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <Server size={18} className="text-text-muted" aria-hidden />
        <span
          role="status"
          aria-label="추론 서버 상태"
          className={cx('inline-flex h-8 items-center gap-2 rounded-full px-3.5 text-[15px] font-semibold', BADGE[s.state])}
        >
          {transitioning && <Loader2 size={14} className="animate-spin" aria-hidden />}
          {STATE_LABEL[s.state]}
        </span>
        {s.gpuName && <span className="tnum font-mono text-[13px] text-text-muted">{s.gpuName}</span>}
        <div className="ml-auto flex gap-2">
          <Button variant="primary" className="w-[104px]" disabled={busy || !canStart(s.state)} onClick={onStart}>
            <Power size={15} aria-hidden /> 켜기
          </Button>
          <Button variant="danger" className="w-[104px]" disabled={busy || !canStop(s.state)} onClick={onStop}>
            <PowerOff size={15} aria-hidden /> 끄기
          </Button>
        </div>
      </div>

      {s.state === 'STARTING' && <p className="text-[14px] text-text-muted">켜는 중입니다. 보통 1~3분 걸립니다.</p>}
      {s.state === 'ERROR' && (
        <p role="alert" className="text-[14px] text-alert">
          오류: {s.errorReason ?? '이유를 알 수 없습니다.'}
        </p>
      )}
      {actionError && (
        <p role="alert" className="text-[14px] text-alert">
          {actionError}
        </p>
      )}

      <dl className="grid gap-3 sm:grid-cols-3">
        <Metric label="켜진 시간" value={s.state === 'OFF' ? '—' : formatUptime(uptimeSeconds)} />
        <Metric
          label="지금까지 요금"
          value={s.state === 'OFF' ? '—' : formatUsd(s.costUsd)}
          sub={s.costPerHourUsd != null ? `시간당 ${formatUsd(s.costPerHourUsd)}` : undefined}
        />
        <Metric label="시험 중인 응시자" value={`${s.activeParticipants}명`} />
      </dl>

      {notice && <p className="text-[14px] text-text-muted">{notice}</p>}
    </Panel>
  )
}

/** 매니저가 서버 추론 감독 회차를 만들면 자동으로 쌓이는 "켜 주세요" 요청. 서버가 준비됨이 되면 자동으로 처리됨이 된다 */
function RequestList({ serverState }: { serverState: VisionServerState | undefined }) {
  const q = useQuery(visionServerRequestsQuery())
  const rows = q.data ? sortRequests(q.data) : []
  const pending = rows.filter((r) => !r.handled).length
  return (
    <Panel label="START REQUESTS" title={`켜기 요청 ${pending > 0 ? `· 대기 ${pending}건` : ''}`} reveal bodyClassName="p-0">
      {q.error && !q.data ? (
        <p role="alert" className="p-5 text-[14px] text-alert">
          {errorMessage(q.error) ?? '요청 목록을 불러오지 못했습니다.'}
        </p>
      ) : !q.data ? (
        <p className="flex items-center gap-2 p-5 text-text-muted">
          <Loader2 size={16} className="animate-spin" aria-hidden /> 불러오는 중
        </p>
      ) : rows.length === 0 ? (
        <p className="p-5 text-[14px] text-text-muted">대기 중인 요청이 없습니다.</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <RequestRow key={r.sessionId} r={r} serverState={serverState} />
          ))}
        </ul>
      )}
    </Panel>
  )
}

const DEADLINE_CLS: Record<DeadlineLevel, string> = {
  ok: 'text-text-muted',
  warn: 'text-brand',
  late: 'text-alert',
}

function RequestRow({ r, serverState }: { r: VisionServerRequest; serverState: VisionServerState | undefined }) {
  const qc = useQueryClient()
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)
  const notify = useMutation({
    mutationFn: () => visionServerRequestsApi.notify(r.sessionId),
    onSuccess: () => setResult({ ok: true, text: '알림을 보냈습니다' }),
    onError: (e) => setResult({ ok: false, text: errorMessage(e) ?? '알림을 보내지 못했습니다' }),
    onSettled: () => void qc.invalidateQueries({ queryKey: queryKeys.visionServerRequests }),
  })
  const blocked = noticeBlockedReason(serverState)
  // 남은 시간은 1분 단위로 보여 주므로 1분마다 다시 그린다
  const now = useNow(60_000)
  const deadline = requestDeadline(r, now)
  return (
    <li className={cx('flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3', r.handled && 'opacity-60')}>
      <span className="min-w-[120px] text-[14px] text-text-muted">{r.companyName ?? '—'}</span>
      <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-text">{r.sessionTitle}</span>
      <span className="tnum font-mono text-[13px] text-text-muted">시작 {fmtTime(r.startsAt)}</span>
      {deadline && (
        <span
          data-testid="request-deadline"
          data-level={deadline.level}
          className={cx('tnum basis-full text-[13px] font-semibold', DEADLINE_CLS[deadline.level])}
        >
          {deadline.text}
        </span>
      )}
      <span
        className={cx(
          'inline-flex h-6 w-[72px] items-center justify-center rounded-full text-[13px] font-semibold',
          r.handled ? 'bg-signal-dim text-signal' : 'bg-brand-dim text-brand',
        )}
      >
        {r.handled ? '처리됨' : '대기 중'}
      </span>
      <span data-testid="request-notice" className="tnum basis-full text-[13px] text-text-muted sm:basis-auto sm:w-[160px]">
        {noticeStatusText(r)}
      </span>
      <span title={blocked ?? undefined} className="inline-flex">
        <Button
          className="h-8 w-[132px] text-[13px]"
          disabled={blocked != null || notify.isPending}
          onClick={() => {
            setResult(null)
            notify.mutate()
          }}
        >
          {notify.isPending ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <Mail size={14} aria-hidden />}
          {r.notifiedAt ? '다시 알리기' : '켰다고 알리기'}
        </Button>
      </span>
      {result && (
        <span role={result.ok ? 'status' : 'alert'} className={cx('basis-full text-[13px]', result.ok ? 'text-signal' : 'text-alert')}>
          {result.text}
        </span>
      )}
    </li>
  )
}

function Metric({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-md border border-line bg-panel-raised px-4 py-3">
      <dt className="label">{label}</dt>
      <dd className="tnum mt-1 font-mono text-[22px] font-semibold text-text">{value}</dd>
      {sub && <p className="mt-0.5 text-[13px] text-text-muted">{sub}</p>}
    </div>
  )
}

function ForceStopDialog({
  count,
  pending,
  onCancel,
  onConfirm,
}: {
  count: number
  pending: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])
  return createPortal(
    <div
      className="fade-in fixed inset-0 z-[70] flex items-center justify-center bg-bg/70 p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="vision-stop-title"
      aria-describedby="vision-stop-body"
      onMouseDown={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div className="w-full max-w-[420px] rounded-xl border border-line bg-panel p-6 shadow-modal">
        <h2 id="vision-stop-title" className="text-[18px] leading-7 font-bold text-text">
          {activeParticipantsWarning(count)}
        </h2>
        <p id="vision-stop-body" className="mt-1 break-keep text-[15px] leading-6 text-text-muted">
          지금 끄면 이 응시자들의 카메라 감독이 멈춥니다. 그래도 끌까요?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={onCancel} disabled={pending}>
            취소
          </Button>
          <Button variant="danger" onClick={onConfirm} disabled={pending}>
            그래도 끄기
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
