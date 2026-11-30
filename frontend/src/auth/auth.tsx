import { createContext, useContext } from 'react'

// 서버가 인증한 회원·역할 타입과 로그인 상태를 React 컴포넌트에 전달하는 컨텍스트.
export type Role = 'USER' | 'MANAGER' | 'PROCTOR' | 'ADMIN'
export type CompanyRole = 'MANAGER' | 'PROCTOR'
export const isCompanyRole = (r: Role | undefined): r is CompanyRole => r === 'MANAGER' || r === 'PROCTOR'
/** 자가진단·크레딧은 일반 회원과 관리자만 쓴다. 기업 계정(매니저·감독관)은 서버도 막는다 */
export const canUseSelfDiagnosis = (r: Role | undefined) => r === 'USER' || r === 'ADMIN'
export const canManageSessions = (r: Role | undefined) => r === 'ADMIN' || r === 'MANAGER'
export const canCreateSessions = (r: Role | undefined) => r === 'MANAGER'
export const canReviewProctor = (r: Role | undefined) => r === 'ADMIN' || r === 'MANAGER' || r === 'PROCTOR'
export type AuthUser = { id: number; email: string; name: string; role: Role; companyName: string | null; companyId?: number | null; emailVerified?: boolean; passwordChangeRequired?: boolean; nickname?: string | null; rankingPublic?: boolean }

export function homeFor(role: Role) {
  return role === 'USER' ? '/tasks' : isCompanyRole(role) ? '/console/sessions' : '/console/tasks'
}

export type AuthApi = {
  user: AuthUser | null
  signedIn: boolean
  loading: boolean
  login: (email: string, password: string) => Promise<AuthUser>
  requestEmailVerification: (email: string) => Promise<{ message: string }>
  signup: (name: string, email: string, password: string, code: string, nickname: string) => Promise<AuthUser>
  logout: () => Promise<void>
  getProfile: () => Promise<AuthUser>
  refreshProfile: () => Promise<AuthUser>
  acceptInvitation: (token: string, name: string, password: string, code: string) => Promise<AuthUser>
  updateName: (name: string) => Promise<AuthUser>
  /** 닉네임 정하기·바꾸기 */
  updateNickname: (nickname: string) => Promise<AuthUser>
  /** 랭킹 공개 동의 켜기·끄기(닉네임이 있어야 켤 수 있다) */
  updateRanking: (rankingPublic: boolean) => Promise<AuthUser>
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
  withdraw: (currentPassword: string) => Promise<void>
}

export const AuthContext = createContext<AuthApi | null>(null)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('AuthProvider 안에서만 쓸 수 있습니다')
  return ctx
}
