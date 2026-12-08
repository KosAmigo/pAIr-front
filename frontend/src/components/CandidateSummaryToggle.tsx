import { useId } from 'react'

/** 회차 만들기와 수정 화면의 "응시자에게 결과 요약 보여 주기" 토글. 기본은 꺼짐 */
export function CandidateSummaryToggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId()
  return (
    <div className="flex items-start gap-3">
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-describedby={`${id}-hint`}
        className="mt-0.5 size-[18px] shrink-0 accent-[var(--color-brand)]"
      />
      <div className="min-w-0">
        <label htmlFor={id} className="cursor-pointer text-[14px] font-semibold text-text">
          응시자에게 결과 요약 보여 주기
        </label>
        <p id={`${id}-hint`} className="mt-0.5 text-[13px] leading-5 text-text-muted">
          켜면 제출한 응시자가 역량별 강점 한 줄을 봅니다. 점수와 순위는 보이지 않습니다.
        </p>
      </div>
    </div>
  )
}
