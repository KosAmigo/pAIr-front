import type { useStartAttempt } from '../exam/hooks/useStartAttempt'
import { CREDIT_PRICES } from '../lib/creditPrices'
import { CreditConfirmModal } from './CreditConfirmModal'
import { StartBlockedModal } from './StartBlockedModal'

/** useStartAttempt 가 띄우는 창 두 개: 시작 전 크레딧 확인, 시작 실패(크레딧 부족 등) 안내 */
export function StartAttemptModals({ attempt }: { attempt: ReturnType<typeof useStartAttempt> }) {
  const { confirm, blocked, close } = attempt
  return (
    <>
      {confirm && (
        <CreditConfirmModal
          title="자가진단 응시를 시작할까요?"
          description="응시를 시작하면"
          cost={CREDIT_PRICES.attemptStart}
          balance={confirm.balance}
          busy={confirm.busy}
          onConfirm={confirm.onConfirm}
          onCancel={confirm.onCancel}
        />
      )}
      {blocked && <StartBlockedModal message={blocked.message} creditShortage={blocked.creditShortage} onClose={close} />}
    </>
  )
}
