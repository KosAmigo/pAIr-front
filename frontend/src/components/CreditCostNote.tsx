import { Coins } from 'lucide-react'
import { Link } from 'react-router-dom'
import { cx } from './cx'

/**
 * 입력 칸 곁에 늘 보이는 비용 한 줄. 채팅과 리포트 질문이 같이 쓴다.
 * 예: "Ctrl+Enter 보내기, 5 + 첨부 2개 10 = 15 크레딧" 과 오른쪽 "잔액 120".
 * 잔액이 모자라면 경고색으로 바꾸고 충전 링크를 보인다(보내기를 막는 건 부른 쪽이 한다).
 * balance 가 null 이면(조회 중, 실패) 잔액은 "확인 중"으로 두고 막지 않는다.
 */
export function CreditCostNote({
  sendLabel,
  cost,
  unit,
  attachCount = 0,
  attachCost = 0,
  balance,
  className,
}: {
  sendLabel: string
  /** 보내면 쓰이는 전체 크레딧 */
  cost: number
  /** 질문 하나의 기본 크레딧 */
  unit: number
  attachCount?: number
  attachCost?: number
  balance: number | null
  className?: string
}) {
  const short = balance != null && balance < cost
  const text =
    attachCount > 0
      ? `${unit.toLocaleString()} + 첨부 ${attachCount}개 ${attachCost.toLocaleString()} = ${cost.toLocaleString()} 크레딧`
      : `${cost.toLocaleString()} 크레딧`
  return (
    <p data-testid="credit-cost" className={cx('tnum flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px]', className)}>
      <span className={cx('inline-flex items-center gap-1 font-semibold', short ? 'text-alert' : 'text-text-muted')}>
        <Coins size={13} aria-hidden />
        {sendLabel} 보내기, {text}
      </span>
      <span role="status" className={short ? 'text-alert' : 'text-text-faint'}>
        {balance == null ? '잔액 확인 중' : short ? `잔액 ${balance.toLocaleString()}, 모자랍니다` : `잔액 ${balance.toLocaleString()}`}
      </span>
      {short && (
        <Link to="/credits" className="font-semibold text-brand underline">
          충전하러 가기
        </Link>
      )}
    </p>
  )
}
