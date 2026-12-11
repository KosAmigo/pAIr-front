import { Coins } from 'lucide-react'
import { Link } from 'react-router-dom'
import { cx } from './cx'

/**
 * 비용 숫자 하나. CreditPill 과 같은 Coins 아이콘을 쓴다. 보내기 버튼 안에서 쓰며 설명은 버튼의 aria-label 과 title 이 맡는다.
 * 색은 버튼 글자색(currentColor)을 따른다: 채운 버튼 위에서도 읽혀야 해서 회색을 고정하지 않는다. 아이콘만 살짝 옅게 해 숫자와 구분한다.
 * short(잔액 부족)는 막힌 버튼 위에 쓰이므로 경고색으로 바꾼다
 */
export function CreditCost({ cost, short = false, className }: { cost: number; short?: boolean; className?: string }) {
  return (
    <span
      data-testid="credit-cost"
      className={cx('tnum inline-flex items-center gap-1 font-semibold', short ? 'text-alert' : 'text-current', className)}
    >
      <Coins size={15} className={short ? 'text-alert' : 'opacity-80'} aria-hidden />
      {cost.toLocaleString()}
    </span>
  )
}

/** 비용 문구: 화면 읽기와 툴팁용. 첨부가 있으면 계산식을 괄호로 덧붙인다 */
export function costHint(cost: number, unit: number, attachCount = 0, attachCost = 0) {
  return attachCount > 0
    ? `${cost.toLocaleString()} 크레딧 사용 (${unit.toLocaleString()} + 첨부 ${attachCount}개 ${attachCost.toLocaleString()})`
    : `${cost.toLocaleString()} 크레딧 사용`
}

/** 잔액이 모자랄 때만 보인다. 잔액 자체는 상단 CreditPill 이 늘 보여 준다 */
export function CreditShortNote({ className }: { className?: string }) {
  return (
    <p role="alert" className={cx('flex items-center gap-2 text-[13px] font-semibold text-alert', className)}>
      크레딧이 모자랍니다
      <Link to="/credits" className="text-brand underline">
        충전
      </Link>
    </p>
  )
}
