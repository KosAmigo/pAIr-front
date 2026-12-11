// 사진 삭제 예정 표시와 보관 연장 (회차 단위). 삭제 예정 2일 전부터 7일씩 최대 2번 연장할 수 있다.
import { useState } from 'react'
import { CalendarClock, Loader2 } from 'lucide-react'
import { canReviewProctor, useAuth } from '../../auth/auth'
import { cx } from '../../components/cx'
import { ErrorState } from '../../components/ErrorState'
import { Button } from '../../components/ui'
import { consoleApi } from '../../consoleApi'
import { useLoad } from '../../data/consoleSessions'
import { queryKeys } from '../../data/queryKeys'
import { ConfirmModal } from './common'
import { retentionNotice } from './evidenceView'
import { fmtTime, useNow } from './format'

export function RetentionBar({
  sessionId,
  serverVision = false,
  className,
}: {
  sessionId: number
  serverVision?: boolean
  className?: string
}) {
  const { user } = useAuth()
  const r = useLoad(queryKeys.consoleRetention(sessionId), () => consoleApi.retention(sessionId))
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const now = useNow(60_000)
  if (r.error && !r.data) return <ErrorState compact className={className} message={`보관 기간: ${r.error}`} onRetry={r.reload} />
  if (!r.data) return null
  const d = r.data
  const n = retentionNotice(d, now, d.extendableFromDaysBefore)
  const allowed = canReviewProctor(user?.role)
  const disabledReason = !allowed ? '감독관·매니저만 연장할 수 있습니다' : n.extendHint
  const extend = () => {
    setBusy(true)
    setError(null)
    consoleApi.extendRetention(sessionId).then(
      (next) => {
        r.setData(() => next)
        setBusy(false)
        setConfirm(false)
      },
      (e: unknown) => {
        setBusy(false)
        setConfirm(false)
        setError(e instanceof Error ? e.message : String(e))
      },
    )
  }
  return (
    <div
      className={cx(
        'flex flex-col gap-2 rounded-md border px-3 py-2 text-[13px]',
        n.tone === 'neutral' ? 'border-line bg-panel' : 'border-caution/40 bg-caution/10',
        className,
      )}
    >
      <div className="flex items-center gap-2">
        <CalendarClock size={15} className="shrink-0" aria-hidden />
        {/* 좁은 감독 패널에서도 삭제 시각과 연장 횟수가 중간에서 끊기지 않게 줄을 나눈다 */}
        <span className="flex min-w-0 flex-1 flex-col break-keep">
          <strong className="font-semibold">{n.text}</strong>
          <span className="tnum flex flex-wrap gap-x-2 font-mono text-[12px] text-text-muted">
            <span className="whitespace-nowrap">{fmtTime(d.expiresAt)} 삭제</span>
            <span className="whitespace-nowrap">{n.usage}</span>
          </span>
        </span>
        <Button
          size="sm"
          variant="secondary"
          disabled={!d.canExtend || !allowed || busy}
          title={disabledReason ?? undefined}
          onClick={() => setConfirm(true)}
        >
          {busy ? <Loader2 size={14} className="animate-spin" aria-hidden /> : null} {d.extensionDays}일 연장
        </Button>
      </div>
      {serverVision && (
        <p className="text-[12px] text-text-muted" data-testid="server-retention-note">
          서버 추론 감독 회차: 이상 구간 사진은 시험 종료 후 {d.baseDays ?? 3}일 보관되고, 삭제 {d.extendableFromDaysBefore ?? 1}일 전부터{' '}
          {d.extensionDays}일씩 최대 {d.maxExtensions}번 연장할 수 있습니다. 웹캠·휴대폰 상시 저장 사진은 시험 종료 3일 뒤 삭제되며 연장되지
          않습니다.
        </p>
      )}
      {disabledReason && !n.expired && <p className="text-[12px] text-text-muted">{disabledReason}</p>}
      {d.history.length > 0 && (
        <ul className="text-[12px] text-text-muted">
          {d.history.map((h) => (
            <li key={h.seq} className="tnum font-mono">
              {h.seq}회 연장: {fmtTime(h.extendedAt)} (사용자 #{h.extendedBy}) → {fmtTime(h.expiresAfter)}까지
            </li>
          ))}
        </ul>
      )}
      {error && <ErrorState compact message={`연장하지 못했습니다: ${error}`} />}
      {confirm && (
        <ConfirmModal
          title="사진 보관을 연장할까요?"
          body={`이 회차의 모든 사진(이벤트 대표 사진·증거 사진)의 삭제 시각이 ${d.extensionDays}일 늦춰집니다. 최대 ${d.maxExtensions}번까지 연장할 수 있고, 누가 언제 연장했는지 기록됩니다.`}
          confirm={busy ? '처리 중' : '연장하기'}
          disabled={busy}
          onConfirm={extend}
          onClose={() => !busy && setConfirm(false)}
        />
      )}
    </div>
  )
}
