import { useState } from 'react'
import { cancelErrorMessage, taskGenApi, type JobRow } from '../../../data/taskGen'
import { ConfirmModal } from '../common'

/** 과제 생성 작업 취소 확인창. 확인하면 취소 요청을 보내고, 끝나면 닫는다. 실패하면 창 안에 이유를 보여 준다 */
export function GenCancelDialog({
  jobId,
  title,
  status,
  onDone,
  onClose,
}: {
  jobId: string
  title: string
  status: JobRow['status']
  onDone: () => void
  onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const running = status === 'RUNNING'

  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      await taskGenApi.cancel(jobId)
      onDone()
      onClose()
    } catch (e) {
      setError(cancelErrorMessage(e))
      setBusy(false)
    }
  }

  return (
    <ConfirmModal
      title={running ? '만드는 중인 작업을 취소할까요?' : '대기 중인 작업을 취소할까요?'}
      danger
      confirm={busy ? '취소하는 중' : '작업 취소'}
      disabled={busy}
      error={error}
      onClose={busy ? () => undefined : onClose}
      onConfirm={() => void confirm()}
      body={
        <div className="flex flex-col gap-2 break-keep text-text-muted">
          <p className="font-semibold text-text">{title}</p>
          {running ? (
            <p>
              지금까지 만든 내용은 버려지고, 배치로 보낸 요청은 취소를 요청해요. 이미 쓴 비용은 돌아오지 않아요. 취소한 뒤에 다시 시도할 수
              있어요.
            </p>
          ) : (
            <p>아직 시작하지 않은 작업이라 비용은 들지 않아요. 취소한 뒤에 다시 시도할 수 있어요.</p>
          )}
        </div>
      }
    />
  )
}
