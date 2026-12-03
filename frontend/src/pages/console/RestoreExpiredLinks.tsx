import { useState } from 'react'
import { RotateCw } from 'lucide-react'
import { canReviewProctor, useAuth } from '../../auth/auth'
import { consoleApi, type ParticipantView, type SessionSummary } from '../../consoleApi'
import { Button } from '../../components/ui'
import { ConfirmModal } from './common'

/** 되살릴 수 있는 대상: 링크가 만료됐고 아직 제출하지 않은 응시자 */
const restorableCount = (participants: ParticipantView[]) => participants.filter((p) => p.linkExpired && !p.submittedAt).length

/**
 * 진행 중인 회차에서 만료된 링크를 한꺼번에 되살리는 버튼 (서버 장애 뒤 등).
 * 되살릴 사람이 없거나 권한이 없으면 그리지 않는다. 시험 시간은 연장되지 않는다.
 */
export function RestoreExpiredLinks({
  session,
  participants,
  reload,
  toast,
}: {
  session: SessionSummary
  participants: ParticipantView[]
  reload: () => void
  toast: (t: string) => void
}) {
  const { user } = useAuth()
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const count = restorableCount(participants)
  if (!canReviewProctor(user?.role) || session.phase !== 'LIVE' || count === 0) return null

  const run = () => {
    setBusy(true)
    setError(null)
    consoleApi.restoreExpiredLinks(session.id).then(
      (r) => {
        setBusy(false)
        setConfirm(false)
        reload()
        toast(r.restored > 0 ? `${r.restored}명의 링크를 되살렸습니다` : '되살릴 응시자가 없습니다 (이미 되살렸거나 제출했습니다)')
      },
      (e: unknown) => {
        setBusy(false)
        setError(e instanceof Error ? e.message : String(e))
      },
    )
  }

  return (
    <>
      <Button size="sm" onClick={() => setConfirm(true)}>
        <RotateCw size={14} aria-hidden />
        만료된 링크 모두 되살리기 ({count}명)
      </Button>
      {confirm && (
        <ConfirmModal
          title={`만료된 링크 ${count}명을 모두 되살릴까요?`}
          body="링크가 만료됐고 아직 제출하지 않은 응시자가 같은 링크로 다시 들어와 이어서 풀 수 있습니다. 종료 시각은 그대로이고 끊긴 동안 흐른 시간은 돌려주지 않습니다. 누가 되살렸는지는 응시자마다 감독 기록에 남습니다."
          confirm={busy ? '처리 중' : '모두 되살리기'}
          disabled={busy}
          error={error}
          onConfirm={run}
          onClose={() => !busy && setConfirm(false)}
        />
      )}
    </>
  )
}
