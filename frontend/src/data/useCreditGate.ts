import { useAuth } from '../auth/auth'
import { useCredits } from './credits'

/**
 * 크레딧 비용을 화면에 보여야 하는지와 지금 잔액.
 * 관리자는 크레딧 제한이 없어(서버가 검사, 차감하지 않음) 비용 표시와 확인 팝업을 모두 뺀다. CreditPill 과 같은 판단이다.
 * balance 가 null 이면 아직 모르는 것이므로(조회 중, 실패) 막지 않고 서버 판단에 맡긴다.
 */
export function useCreditGate(): { applies: boolean; balance: number | null } {
  const { user } = useAuth()
  const { state } = useCredits()
  return { applies: user?.role !== 'ADMIN', balance: state.status === 'ready' ? state.balance : null }
}
