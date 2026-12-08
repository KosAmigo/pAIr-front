import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CheckMark } from './CheckMark'
import { cx } from './cx'

const docLink = 'font-semibold text-brand hover:underline'
/** 약관·방침 링크. 새 탭으로 열어 쓰던 양식이 지워지지 않게 한다 */
export const TermsLink = () => (
  <Link to="/terms" target="_blank" className={docLink}>
    서비스 이용약관
  </Link>
)
export const PrivacyLink = () => (
  <Link to="/privacy" target="_blank" className={docLink}>
    개인정보 처리방침
  </Link>
)

/** 필수 동의 체크박스. 글자를 눌러도 바뀌고, 안의 링크는 문서를 새 탭으로 연다 */
export function LegalConsent({
  checked,
  onChange,
  children,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  children: ReactNode
}) {
  return (
    <label
      className={cx(
        'relative flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-[14px] text-text transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40',
        checked ? 'border-brand/50 bg-brand-dim' : 'border-line bg-panel hover:border-line-strong',
      )}
    >
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="sr-only" />
      <CheckMark on={checked} />
      <span>{children}</span>
    </label>
  )
}

/** 일반 가입, 초대 수락, 기업 담당자 온보딩: 약관과 방침 모두 */
export function AccountConsent({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <LegalConsent checked={checked} onChange={onChange}>
      <TermsLink />과 <PrivacyLink />에 동의합니다
    </LegalConsent>
  )
}
