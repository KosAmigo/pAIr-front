// 닉네임 입력 아래 한 줄 안내: 확인 중 / 쓸 수 있음 / 이유. 화면 읽기 프로그램이 바뀔 때 읽도록 aria-live
import { Check, Loader2, TriangleAlert } from 'lucide-react'
import type { NicknameCheck } from '../data/nickname'

export function NicknameStatus({ id, check, hint }: { id: string; check: NicknameCheck; hint: string }) {
  const body =
    check.state === 'checking' ? (
      <span className="inline-flex items-center gap-1 text-text-muted">
        <Loader2 size={13} className="animate-spin" aria-hidden /> 확인 중
      </span>
    ) : check.state === 'ok' ? (
      <span className="inline-flex items-center gap-1 text-signal">
        <Check size={13} aria-hidden /> 쓸 수 있는 닉네임입니다.
      </span>
    ) : check.state === 'invalid' || check.state === 'taken' || check.state === 'error' ? (
      <span className="inline-flex items-center gap-1 text-alert">
        <TriangleAlert size={13} aria-hidden /> {check.message}
      </span>
    ) : (
      <span className="text-text-muted">{hint}</span>
    )
  return (
    <p id={id} aria-live="polite" className="text-[13px]">
      {body}
    </p>
  )
}
