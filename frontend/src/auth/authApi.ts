import type { AuthUser } from './auth'
import { LEGAL_VERSIONS } from '../legal/legalText.ts'

const KEY = 'pair.auth'

/**
 * 저장하는 로그인 정보. 갱신 토큰은 서버가 httpOnly 쿠키(pair_refresh)로 주고받아 스크립트가 읽을 수 없고, 여기에는 두지 않는다.
 * refreshToken 은 이 변경 전에 저장된 세션에만 남아 있다(첫 갱신 때 한 번 보내 쿠키로 옮기고 지운다).
 */
export type AuthSession = { token: string; refreshToken?: string; expiresIn?: number; sessionKey?: string; user: AuthUser }

/** 응답 본문에 갱신 토큰이 있어도(서버 1차 호환) 저장하지 않는다 */
function withoutRefreshToken(session: AuthSession): AuthSession {
  const copy = { ...session }
  delete copy.refreshToken
  return copy
}

function randomSessionKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function newAuthSession(session: AuthSession): AuthSession {
  return { ...withoutRefreshToken(session), sessionKey: randomSessionKey() }
}
export class AuthRequestError extends Error {
  readonly status: number
  readonly retryAfterMs?: number

  constructor(message: string, status: number, retryAfterMs?: number) {
    super(message)
    this.status = status
    this.retryAfterMs = retryAfterMs
  }
}

export class AuthSessionExpiredError extends AuthRequestError {
  constructor() {
    super('로그인이 만료되었습니다. 다시 로그인해 주세요.', 401)
  }
}

export function readAuthSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const value = JSON.parse(raw) as Partial<AuthSession>
    return typeof value.token === 'string' && value.user ? (value as AuthSession) : null
  } catch {
    return null
  }
}

export function saveAuthSession(session: AuthSession | null) {
  if (session)
    localStorage.setItem(KEY, JSON.stringify(session)) // NOSONAR: 로그인 응답을 같은 출처 저장소에만 둔다
  else localStorage.removeItem(KEY)
  listeners.forEach((listener) => listener())
}

const listeners = new Set<() => void>()

export function subscribeAuthSession(listener: () => void): () => void {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY || event.key === null) listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

let refreshInFlight: Promise<AuthSession> | null = null

async function withRefreshLock<T>(operation: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks) {
    return navigator.locks.request('pair.auth.refresh', operation)
  }
  return operation()
}

export async function ensureAuthSessionKey(): Promise<AuthSession | null> {
  const session = readAuthSession()
  if (!session?.refreshToken || session.sessionKey) return session
  return withRefreshLock(async () => {
    const current = readAuthSession()
    if (!current || current.token !== session.token || !current.refreshToken || current.sessionKey) return current
    // 옛 세션의 갱신 토큰은 첫 갱신 때 쿠키로 옮겨야 하므로 여기서는 남긴다
    const migrated = { ...current, sessionKey: randomSessionKey() }
    saveAuthSession(migrated)
    return migrated
  })
}

async function refreshSession(failedSession: AuthSession): Promise<AuthSession> {
  if (refreshInFlight) {
    const refreshed = await refreshInFlight
    if (failedSession.sessionKey && refreshed.sessionKey === failedSession.sessionKey && readAuthSession()?.token === refreshed.token)
      return refreshed
    throw new AuthSessionExpiredError()
  }
  const pending = withRefreshLock(async () => {
    const current = readAuthSession()
    if (!current) throw new AuthSessionExpiredError()
    if (failedSession.sessionKey && current.sessionKey !== failedSession.sessionKey) throw new AuthSessionExpiredError()
    // 다른 탭이 이미 갱신했으면(갱신 토큰은 쿠키라 탭끼리 같이 쓴다) 그 결과를 쓴다
    if (current.token !== failedSession.token) {
      if (failedSession.sessionKey && current.sessionKey === failedSession.sessionKey) return current
      throw new AuthSessionExpiredError()
    }

    let response: Response
    try {
      // 갱신 토큰은 브라우저가 쿠키로 붙인다. 이 변경 전에 저장된 세션만 본문으로 한 번 보내 쿠키로 옮긴다
      response = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'same-origin',
        ...(current.refreshToken
          ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: current.refreshToken }) }
          : {}),
      })
    } catch {
      throw new AuthRequestError('서버에 연결할 수 없습니다. 로그인 상태를 갱신하지 못했습니다.', 0)
    }
    if (!response.ok) {
      if (response.status === 401) {
        const latest = readAuthSession()
        if (latest?.token === current.token && latest.sessionKey === current.sessionKey) saveAuthSession(null)
        throw new AuthSessionExpiredError()
      }
      throw new AuthRequestError(`로그인 상태를 갱신하지 못했습니다 (${response.status}).`, response.status)
    }
    let next: unknown
    try {
      next = await response.json()
    } catch {
      throw new AuthRequestError('로그인 갱신 응답이 올바르지 않습니다.', 0)
    }
    if (
      typeof next !== 'object' ||
      next === null ||
      !('token' in next) ||
      typeof next.token !== 'string' ||
      !next.token ||
      !('user' in next) ||
      typeof next.user !== 'object' ||
      next.user === null
    ) {
      throw new AuthRequestError('로그인 갱신 응답이 올바르지 않습니다.', 0)
    }
    const latest = readAuthSession()
    if (!latest || latest.token !== current.token || latest.sessionKey !== current.sessionKey) throw new AuthSessionExpiredError()
    // 새 갱신 토큰은 쿠키로 왔다. 옛 세션에 남아 있던 갱신 토큰은 여기서 지운다
    const updated: AuthSession = { ...withoutRefreshToken(latest), token: next.token }
    if ('expiresIn' in next && typeof next.expiresIn === 'number') updated.expiresIn = next.expiresIn
    saveAuthSession(updated)
    return updated
  })
  refreshInFlight = pending
  try {
    return await pending
  } finally {
    if (refreshInFlight === pending) refreshInFlight = null
  }
}

/** Retries a protected request once after refreshing the session that sent it. */
export async function authenticatedFetch(path: string, init: RequestInit, token?: string): Promise<Response> {
  const initial = await ensureAuthSessionKey()
  const sentToken = token ?? initial?.token
  const send = (accessToken?: string) => {
    const headers = new Headers(init.headers)
    if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
    return fetch(path, { ...init, headers })
  }
  const response = await fetch(path, init)
  if (response.status !== 401 || !sentToken) return response
  const current = readAuthSession()
  if (!initial || !current || initial.token !== sentToken) return response
  if (initial.sessionKey && current.sessionKey !== initial.sessionKey) return response
  if (current.token !== sentToken && (!initial.sessionKey || current.sessionKey !== initial.sessionKey)) return response
  const next = await refreshSession(initial)
  const retry = await send(next.token)
  if (path === '/api/auth/me' && retry.status === 401) {
    const latest = readAuthSession()
    if (latest?.token === next.token && latest.sessionKey === next.sessionKey) saveAuthSession(null)
  }
  return retry
}

async function request<T>(path: string, method: string, body?: unknown, token?: string): Promise<T> {
  let response: Response
  try {
    const init = {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }
    response = path === '/api/auth/me' ? await authenticatedFetch(path, init, token) : await fetch(path, init)
  } catch (error) {
    if (error instanceof AuthRequestError) throw error
    throw new AuthRequestError('서버에 연결할 수 없습니다. 백엔드 서버가 켜져 있는지 확인하세요.', 0)
  }

  if (!response.ok) {
    let message = `요청 실패 (${response.status})`
    let payload: unknown
    try {
      payload = await response.json()
      if (typeof payload === 'object' && payload !== null && 'message' in payload && typeof payload.message === 'string') {
        message = payload.message
      }
    } catch {
      // 응답 본문이 JSON이 아닐 수 있다.
    }
    const retryAfter = response.headers.get('Retry-After')
    const retryAfterSeconds = retryAfter === null ? Number.NaN : Number(retryAfter)
    const retryAfterDate = retryAfter === null ? Number.NaN : Date.parse(retryAfter)
    const retryAfterMs =
      Number.isFinite(retryAfterSeconds) && retryAfterSeconds >= 0
        ? retryAfterSeconds * 1000
        : Number.isFinite(retryAfterDate)
          ? Math.max(0, retryAfterDate - Date.now())
          : undefined
    throw new AuthRequestError(message, response.status, retryAfterMs)
  }
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

export const authApi = {
  /** 이메일로 6자리 인증 코드를 발송한다. */
  requestEmailVerification: (email: string) => request<{ message: string }>('/api/auth/email-verifications', 'POST', { email }),
  /** 이메일과 비밀번호로 로그인해 토큰과 회원 정보를 받는다. */
  login: (email: string, password: string) => request<AuthSession>('/api/auth/login', 'POST', { email, password }),
  /** 일반 회원 계정을 만들고 즉시 로그인 토큰을 발급받는다. */
  signup: (name: string, email: string, password: string, code: string, nickname: string) =>
    request<AuthSession>('/api/auth/signup', 'POST', { name, email, password, code, nickname, ...LEGAL_VERSIONS }),
  /** 닉네임을 쓸 수 있는지. 로그인했으면 토큰을 넘겨 본인 지금 닉네임은 쓸 수 있다고 본다 */
  checkNickname: (nickname: string, token?: string) =>
    request<{ available: boolean; message: string | null }>(
      `/api/auth/nicknames/availability?nickname=${encodeURIComponent(nickname)}`,
      'GET',
      undefined,
      token,
    ),
  updateNickname: (token: string, nickname: string) => request<AuthUser>('/api/auth/me/nickname', 'PATCH', { nickname }, token),
  updateRanking: (token: string, rankingPublic: boolean) => request<AuthUser>('/api/auth/me/ranking', 'PATCH', { rankingPublic }, token),
  /** 저장된 bearer 토큰의 유효성과 최신 회원 정보를 서버에서 확인한다. */
  me: (token: string) => request<AuthUser>('/api/auth/me', 'GET', undefined, token),
  /** 내 정보 수정: 이름만 바꾼다. 바뀐 회원 정보를 돌려받는다. */
  updateName: (token: string, name: string) => request<AuthUser>('/api/auth/me', 'PATCH', { name }, token),
  /** agreed: 기업 담당자 온보딩에서 약관·방침에 동의했으면 그 버전을 함께 보낸다(온보딩 계정은 동의 없이 바꿀 수 없다) */
  changePassword: (token: string, currentPassword: string, newPassword: string, agreed = false) =>
    request<void>('/api/auth/password', 'PATCH', { currentPassword, newPassword, ...(agreed ? LEGAL_VERSIONS : {}) }, token),
  withdraw: (token: string, currentPassword: string) => request<void>('/api/auth/withdrawal', 'POST', { currentPassword }, token),
  /** 서버 세션을 폐기해 현재 토큰을 무효화한다. */
  /** 갱신 토큰은 쿠키로 간다(서버가 지운다). 이 변경 전에 저장된 세션만 본문으로 보낸다 */
  logout: (legacyRefreshToken?: string) =>
    request<void>('/api/auth/logout', 'POST', legacyRefreshToken ? { refreshToken: legacyRefreshToken } : undefined),
}

export async function logoutSession(): Promise<void> {
  const original = await ensureAuthSessionKey()
  let refreshError: unknown
  if (refreshInFlight) {
    try {
      await refreshInFlight
    } catch (error) {
      if (!(error instanceof AuthSessionExpiredError)) refreshError = error
    }
  }
  await withRefreshLock(async () => {
    const session = readAuthSession()
    if (!session || !original || (original.sessionKey ? session.sessionKey !== original.sessionKey : session.token !== original.token))
      return
    saveAuthSession(null)
    await authApi.logout(session.refreshToken)
  })
  if (refreshError) throw refreshError
}
