import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AuthContext, type AuthApi, type AuthUser } from './auth'
import {
  authApi,
  ensureAuthSessionKey,
  logoutSession,
  newAuthSession,
  readAuthSession,
  saveAuthSession,
  subscribeAuthSession,
  type AuthSession,
  AuthRequestError,
  AuthSessionExpiredError,
} from './authApi'
import { accountMutation } from './account'
import { CreditProvider } from '../data/CreditProvider'
import { companyApi } from '../company/companyApi'
import { needsOnboarding } from '../company/policy'
import { queryClient } from '../queryClient'
import { userChanged } from './sessionChange'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(readAuthSession)
  const sessionRef = useRef(session)
  const [loading, setLoading] = useState(session !== null)
  const token = session?.token
  const userId = session?.user.id ?? null

  const set = useCallback((next: AuthSession | null) => {
    saveAuthSession(next)
    sessionRef.current = next
    setSession(next)
  }, [])

  const clearToken = useCallback(
    (token: string) => {
      if (sessionRef.current?.token === token) set(null)
    },
    [set],
  )

  // 효과는 자식보다 나중에 돌아 이전 화면의 정리가 끝난 뒤 비우고, 이후 새 화면은 새 세션 헤더로 요청한다.
  const lastUserId = useRef(userId)
  useEffect(() => {
    if (userChanged(lastUserId.current, userId)) queryClient.clear()
    lastUserId.current = userId
  }, [userId])

  useEffect(() => {
    const sync = () => {
      const current = readAuthSession()
      sessionRef.current = current
      setSession(current)
    }
    const unsubscribe = subscribeAuthSession(sync)
    sync()
    return unsubscribe
  }, [])

  useEffect(() => {
    let active = true
    if (!token) return
    authApi
      .me(token)
      .then((user) => {
        if (!active) return
        const current = sessionRef.current
        if (current?.token === token) set({ ...current, user })
      })
      .catch((error: unknown) => {
        if (!active) return
        if (error instanceof AuthRequestError && error.status === 401) {
          clearToken(token)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [token, set, clearToken])

  const logout = useCallback(async () => {
    await logoutSession()
  }, [])

  const getProfile = useCallback(async () => {
    if (!token) throw new AuthSessionExpiredError()
    try {
      return await authApi.me(token)
    } catch (error) {
      if (error instanceof AuthRequestError && error.status === 401) {
        clearToken(token)
        throw new AuthSessionExpiredError()
      }
      throw error
    }
  }, [token, clearToken])

  const clearAccountSession = useCallback(
    (expected: AuthSession) => {
      const current = sessionRef.current
      if (current && (expected.sessionKey ? current.sessionKey === expected.sessionKey : current.token === expected.token)) {
        set(null)
      }
    },
    [set],
  )

  /** 내 정보를 바꾸는 요청(이름·닉네임·랭킹 공개). 401 이면 세션을 지우고, 요청 중 토큰이 갱신됐을 수 있으므로 지금 세션에 회원 정보만 바꿔 넣는다 */
  const updateMe = useCallback(
    async (call: (accessToken: string) => Promise<AuthUser>) => {
      const expected = sessionRef.current
      if (!expected) throw new AuthSessionExpiredError()
      let user: AuthUser
      try {
        user = await call(expected.token)
      } catch (error) {
        if (error instanceof AuthRequestError && error.status === 401) {
          clearToken(expected.token)
          throw new AuthSessionExpiredError()
        }
        throw error
      }
      const current = sessionRef.current
      if (current && (expected.sessionKey ? current.sessionKey === expected.sessionKey : current.token === expected.token))
        set({ ...current, user })
      return user
    },
    [clearToken, set],
  )

  const api = useMemo<AuthApi>(
    () => ({
      user: session?.user ?? null,
      signedIn: session != null,
      loading,
      logout,
      getProfile,
      refreshProfile: async () => {
        const expected = sessionRef.current
        if (!expected) throw new AuthSessionExpiredError()
        const user = await getProfile()
        const current = sessionRef.current
        if (!current || (expected.sessionKey ? current.sessionKey !== expected.sessionKey : current.token !== expected.token))
          throw new AuthSessionExpiredError()
        set({ ...current, user })
        return user
      },
      acceptInvitation: async (inviteToken, name, password, code) => {
        const response = await companyApi.accept(inviteToken, name, password, code)
        set(newAuthSession(response))
        return response.user
      },
      updateName: (name) => updateMe((accessToken) => authApi.updateName(accessToken, name.trim())),
      updateNickname: (nickname) => updateMe((accessToken) => authApi.updateNickname(accessToken, nickname.trim())),
      updateRanking: (rankingPublic) => updateMe((accessToken) => authApi.updateRanking(accessToken, rankingPublic)),
      changePassword: async (currentPassword, newPassword, agreed) => {
        if (!token) throw new AuthSessionExpiredError()
        const expected = await ensureAuthSessionKey()
        if (!expected || (session?.sessionKey ? expected.sessionKey !== session.sessionKey : expected.token !== token))
          throw new AuthSessionExpiredError()
        await accountMutation(
          expected.token,
          (accessToken) => authApi.changePassword(accessToken, currentPassword, newPassword, agreed),
          () => clearAccountSession(expected),
        )
      },
      withdraw: async (currentPassword) => {
        if (!token) throw new AuthSessionExpiredError()
        const expected = await ensureAuthSessionKey()
        if (!expected || (session?.sessionKey ? expected.sessionKey !== session.sessionKey : expected.token !== token))
          throw new AuthSessionExpiredError()
        await accountMutation(
          expected.token,
          (accessToken) => authApi.withdraw(accessToken, currentPassword),
          () => clearAccountSession(expected),
        )
      },
      login: async (email, password) => {
        const response = await authApi.login(email, password)
        set(newAuthSession(response))
        return response.user
      },
      requestEmailVerification: (email) => authApi.requestEmailVerification(email),
      signup: async (name, email, password, code, nickname) => {
        const response = await authApi.signup(name, email, password, code, nickname)
        set(newAuthSession(response))
        return response.user
      },
    }),
    [session, loading, logout, set, token, clearAccountSession, getProfile, updateMe],
  )

  return (
    <AuthContext.Provider value={api}>
      <CreditProvider token={session && !needsOnboarding(session.user) ? session.token : null}>{children}</CreditProvider>
    </AuthContext.Provider>
  )
}
