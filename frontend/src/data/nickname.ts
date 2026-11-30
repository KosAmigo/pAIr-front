// 닉네임 확인 (회원가입·마이페이지). 규칙은 서버(NicknameService)와 같다: 앞뒤 공백을 뺀 2~12자, 한글·영문·숫자·밑줄(_)만.
// 형식은 바로 화면에서 보고, 중복은 입력이 멈춘 뒤 서버에 묻는다 (GET /api/auth/nicknames/availability).
import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { authApi } from '../auth/authApi'
import { queryKeys } from './queryKeys'

const ALLOWED = /^[가-힣A-Za-z0-9_]{2,12}$/

/** 형식이 틀리면 이유, 맞으면 null */
export function nicknameFormatProblem(raw: string): string | null {
  const n = raw.trim()
  if (!n) return '닉네임을 입력해 주세요.'
  if (!ALLOWED.test(n)) return '닉네임은 2~12자의 한글, 영문, 숫자, 밑줄(_)만 쓸 수 있습니다.'
  return null
}

export type NicknameCheck =
  | { state: 'empty' }
  | { state: 'invalid'; message: string }
  | { state: 'checking' }
  | { state: 'ok' }
  | { state: 'taken'; message: string }
  | { state: 'error'; message: string }

/** 닉네임 입력을 확인한다. token 을 넘기면 본인 지금 닉네임은 쓸 수 있다고 본다(마이페이지) */
export function useNicknameCheck(raw: string, token?: string, delayMs = 400): NicknameCheck {
  const nickname = raw.trim()
  const [settled, setSettled] = useState(nickname)
  useEffect(() => {
    const t = window.setTimeout(() => setSettled(nickname), delayMs)
    return () => window.clearTimeout(t)
  }, [nickname, delayMs])
  const problem = nickname ? nicknameFormatProblem(nickname) : null
  const q = useQuery({
    queryKey: queryKeys.nicknameAvailability(settled),
    queryFn: () => authApi.checkNickname(settled, token),
    enabled: !!settled && nicknameFormatProblem(settled) === null,
    staleTime: 10_000,
    retry: false,
  })
  if (!nickname) return { state: 'empty' }
  if (problem) return { state: 'invalid', message: problem }
  if (settled !== nickname || q.isPending) return { state: 'checking' }
  if (q.error) return { state: 'error', message: '닉네임을 확인하지 못했습니다. 잠시 뒤 다시 시도해 주세요.' }
  return q.data?.available ? { state: 'ok' } : { state: 'taken', message: q.data?.message ?? '쓸 수 없는 닉네임입니다.' }
}
