import { useEffect, useRef, useState, type FormEvent, type Ref } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useAuth, type AuthUser } from '../auth/auth'
import { accountErrorMessage, validateName, validateNewPassword } from '../auth/account'
import { AuthSessionExpiredError } from '../auth/authApi'
import { queryKeys } from '../data/queryKeys'
import { ErrorState } from '../components/ErrorState'
import { PageHeader, SelfShell } from '../components/SelfShell'
import { Button, Panel } from '../components/ui'
import { NicknameStatus } from '../components/NicknameStatus'
import { cx } from '../components/cx'
import { useNicknameCheck } from '../data/nickname'

const inputClass =
  'h-11 w-full rounded-sm border border-line-strong bg-panel px-3 text-[16px] text-text outline-none focus:border-brand focus:shadow-[0_0_0_3px_rgb(108_71_255/0.15)]'
const roleLabels = { MANAGER: '담당자', PROCTOR: '감독관', ADMIN: '관리자' } as const

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  describedBy,
  errorId,
  inputRef,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  autoComplete: 'current-password' | 'new-password'
  describedBy?: string
  errorId?: string
  inputRef?: Ref<HTMLInputElement>
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[14px] font-semibold text-text">
        {label}
      </label>
      <input
        ref={inputRef}
        id={id}
        type="password"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        required
        aria-invalid={errorId ? true : undefined}
        aria-describedby={[describedBy, errorId].filter(Boolean).join(' ') || undefined}
        className={inputClass}
      />
    </div>
  )
}

export default function MyPage() {
  const { user: authUser, getProfile, updateName, changePassword, withdraw } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const profileKey = queryKeys.profile(authUser?.id ?? 0)
  const profileQ = useQuery({ queryKey: profileKey, queryFn: () => getProfile(), retry: false, staleTime: 0, gcTime: 0 })
  const profile: AuthUser | null = profileQ.data ?? null
  const loading = profileQ.isPending
  const profileError = profileQ.error
  const loadError =
    profileError && !(profileError instanceof AuthSessionExpiredError)
      ? profileError instanceof Error
        ? profileError.message
        : '회원 정보를 불러오지 못했습니다.'
      : null
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [withdrawalPassword, setWithdrawalPassword] = useState('')
  const [confirmWithdrawal, setConfirmWithdrawal] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [withdrawalError, setWithdrawalError] = useState<string | null>(null)
  const [pending, setPending] = useState<'name' | 'password' | 'withdrawal' | null>(null)
  const [editingName, setEditingName] = useState(false)
  const [nameDraft, setNameDraft] = useState('')
  const [nameError, setNameError] = useState<string | null>(null)
  const [nameSaved, setNameSaved] = useState(false)
  const nameInputRef = useRef<HTMLInputElement>(null)
  const withdrawalInputRef = useRef<HTMLInputElement>(null)
  const withdrawalButtonRef = useRef<HTMLButtonElement>(null)
  const openedWithdrawalRef = useRef(false)

  useEffect(() => {
    if (confirmWithdrawal) {
      openedWithdrawalRef.current = true
      withdrawalInputRef.current?.focus()
    } else if (openedWithdrawalRef.current) {
      withdrawalButtonRef.current?.focus()
      openedWithdrawalRef.current = false
    }
  }, [confirmWithdrawal])

  useEffect(() => {
    if (profileError instanceof AuthSessionExpiredError) {
      navigate('/login', { replace: true, state: { authMessage: profileError.message } })
    }
  }, [profileError, navigate])

  const handleError = (error: unknown, setError: (message: string) => void) => {
    if (error instanceof AuthSessionExpiredError) {
      navigate('/login', { replace: true, state: { authMessage: error.message } })
    } else {
      setError(accountErrorMessage(error))
    }
  }

  useEffect(() => {
    if (editingName) nameInputRef.current?.focus()
  }, [editingName])

  const startNameEdit = () => {
    setNameDraft(profile?.name ?? '')
    setNameError(null)
    setNameSaved(false)
    setEditingName(true)
  }

  const submitName = async (event: FormEvent) => {
    event.preventDefault()
    const error = validateName(nameDraft)
    if (error) {
      setNameError(error)
      return
    }
    if (nameDraft.trim() === profile?.name) {
      setEditingName(false)
      return
    }
    setNameError(null)
    setPending('name')
    try {
      const user = await updateName(nameDraft)
      queryClient.setQueryData(profileKey, user)
      setEditingName(false)
      setNameSaved(true)
    } catch (error) {
      handleError(error, setNameError)
    } finally {
      setPending(null)
    }
  }

  const submitPassword = async (event: FormEvent) => {
    event.preventDefault()
    const error = validateNewPassword(newPassword, confirmation)
    if (error) {
      setPasswordError(error)
      return
    }
    setPasswordError(null)
    setPending('password')
    try {
      await changePassword(currentPassword, newPassword)
      navigate('/login', { replace: true, state: { authMessage: '비밀번호가 변경되었습니다. 다시 로그인해 주세요.' } })
    } catch (error) {
      handleError(error, setPasswordError)
    } finally {
      setPending(null)
    }
  }

  const submitWithdrawal = async (event: FormEvent) => {
    event.preventDefault()
    setWithdrawalError(null)
    setPending('withdrawal')
    try {
      await withdraw(withdrawalPassword)
      navigate('/login', { replace: true, state: { authMessage: '회원 탈퇴가 완료되었습니다.' } })
    } catch (error) {
      handleError(error, setWithdrawalError)
    } finally {
      setPending(null)
    }
  }

  return (
    <SelfShell header={<PageHeader label="ACCOUNT" title="마이페이지" />}>
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-5 px-4 py-8 sm:px-8">
        {loading ? (
          <p role="status" className="text-text-muted">
            회원 정보를 불러오는 중입니다…
          </p>
        ) : loadError ? (
          <ErrorState message={loadError} onRetry={() => void profileQ.refetch()} />
        ) : (
          profile && (
            <>
              <Panel label="PROFILE" title="기본 정보">
                <dl className="grid gap-4 text-[15px] sm:grid-cols-2">
                  <div>
                    <dt className="text-text-muted">{editingName ? <label htmlFor="profile-name">이름</label> : '이름'}</dt>
                    <dd className="mt-1">
                      {editingName ? (
                        <form onSubmit={submitName} className="flex flex-col gap-2">
                          <input
                            ref={nameInputRef}
                            id="profile-name"
                            value={nameDraft}
                            maxLength={50}
                            autoComplete="name"
                            onChange={(event) => setNameDraft(event.target.value)}
                            aria-invalid={nameError ? true : undefined}
                            aria-describedby={nameError ? 'name-error' : undefined}
                            className={inputClass}
                          />
                          {nameError && (
                            <p id="name-error" role="alert" className="text-[14px] text-alert">
                              {nameError}
                            </p>
                          )}
                          <div className="flex flex-wrap gap-2">
                            <Button type="submit" variant="primary" disabled={pending !== null}>
                              {pending === 'name' ? '저장 중…' : '저장'}
                            </Button>
                            <Button
                              disabled={pending !== null}
                              onClick={() => {
                                setEditingName(false)
                                setNameError(null)
                              }}
                            >
                              취소
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-text">{profile.name}</span>
                          <Button size="sm" disabled={pending !== null} onClick={startNameEdit}>
                            이름 변경
                          </Button>
                        </div>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-text-muted">이메일</dt>
                    <dd className="mt-1 break-all font-semibold text-text">{profile.email}</dd>
                  </div>
                  {profile.role !== 'USER' && (
                    <div>
                      <dt className="text-text-muted">역할</dt>
                      <dd className="mt-1 text-text">{roleLabels[profile.role]}</dd>
                    </div>
                  )}
                  {profile.companyName != null && (
                    <div>
                      <dt className="text-text-muted">기업명</dt>
                      <dd className="mt-1 text-text">{profile.companyName}</dd>
                    </div>
                  )}
                </dl>
                {nameSaved && (
                  <p role="status" className="mt-4 text-[14px] text-text">
                    이름을 변경했습니다.
                  </p>
                )}
                <p className="mt-4 text-[13px] text-text-muted">이메일은 로그인 아이디라 변경할 수 없습니다.</p>
              </Panel>

              {profile.role === 'USER' && (
                <RankingProfile
                  profile={profile}
                  onSaved={(user) => queryClient.setQueryData(profileKey, user)}
                  onError={(error, set) => handleError(error, set)}
                />
              )}

              <Panel label="SECURITY" title="비밀번호 변경">
                <p className="mb-4 text-[14px] text-text-muted">변경하면 모든 기기에서 로그아웃되며 다시 로그인해야 합니다.</p>
                <form onSubmit={submitPassword} className="flex flex-col gap-4">
                  <PasswordField
                    id="current-password"
                    label="현재 비밀번호"
                    value={currentPassword}
                    onChange={setCurrentPassword}
                    autoComplete="current-password"
                    errorId={passwordError ? 'password-error' : undefined}
                  />
                  <PasswordField
                    id="new-password"
                    label="새 비밀번호"
                    value={newPassword}
                    onChange={setNewPassword}
                    autoComplete="new-password"
                    describedBy="password-hint"
                    errorId={passwordError ? 'password-error' : undefined}
                  />
                  <p id="password-hint" className="text-[13px] text-text-muted">
                    8~72자
                  </p>
                  <PasswordField
                    id="confirm-password"
                    label="새 비밀번호 확인"
                    value={confirmation}
                    onChange={setConfirmation}
                    autoComplete="new-password"
                    errorId={passwordError ? 'password-error' : undefined}
                  />
                  {passwordError && (
                    <p id="password-error" role="alert" className="text-[14px] text-alert">
                      {passwordError}
                    </p>
                  )}
                  <Button type="submit" variant="primary" disabled={pending !== null} className="self-start">
                    {pending === 'password' ? '변경 중…' : '비밀번호 변경'}
                  </Button>
                </form>
              </Panel>

              <Panel label="ACCOUNT" title="회원 탈퇴">
                {profile.role === 'ADMIN' ? (
                  <p className="text-[14px] text-text-muted">관리자 계정은 탈퇴할 수 없습니다.</p>
                ) : confirmWithdrawal ? (
                  <form id="withdrawal-confirmation" onSubmit={submitWithdrawal} className="flex flex-col gap-4">
                    <p className="text-[14px] leading-6 text-text">
                      탈퇴하면 계정 정보는 익명 처리됩니다. 응시·채점 기록, 크레딧 원장, 기업 초대 및 실전 응시자 정보는 보존됩니다. 탈퇴를
                      진행하시겠습니까?
                    </p>
                    <PasswordField
                      inputRef={withdrawalInputRef}
                      id="withdrawal-password"
                      label="탈퇴 확인 비밀번호"
                      value={withdrawalPassword}
                      onChange={setWithdrawalPassword}
                      autoComplete="current-password"
                      errorId={withdrawalError ? 'withdrawal-error' : undefined}
                    />
                    {withdrawalError && (
                      <p id="withdrawal-error" role="alert" className="text-[14px] text-alert">
                        {withdrawalError}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" variant="danger" disabled={pending !== null}>
                        {pending === 'withdrawal' ? '탈퇴 처리 중…' : '탈퇴 최종 확인'}
                      </Button>
                      <Button
                        disabled={pending !== null}
                        onClick={() => {
                          setConfirmWithdrawal(false)
                          setWithdrawalPassword('')
                          setWithdrawalError(null)
                        }}
                      >
                        취소
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div>
                    <p className="mb-4 text-[14px] text-text-muted">
                      탈퇴 전 비밀번호와 보존되는 정보를 확인합니다.
                      {(profile.role === 'MANAGER' || profile.role === 'PROCTOR') &&
                        ' 소속 기업에 취소되지 않은 예정·진행 중 회차가 있으면 탈퇴할 수 없습니다.'}
                    </p>
                    <Button
                      ref={withdrawalButtonRef}
                      variant="danger"
                      disabled={pending !== null}
                      onClick={() => setConfirmWithdrawal(true)}
                    >
                      회원 탈퇴
                    </Button>
                  </div>
                )}
              </Panel>
            </>
          )
        )}
      </div>
    </SelfShell>
  )
}

/**
 * 닉네임과 랭킹 공개 동의 (일반 회원만). 닉네임은 랭킹에 보이는 이름이고, 랭킹 공개는 닉네임이 있어야 켤 수 있다.
 * 공개하지 않아도 내 MMR·티어는 본인 화면에서 볼 수 있다(기획안 §5.1).
 */
function RankingProfile({
  profile,
  onSaved,
  onError,
}: {
  profile: AuthUser
  onSaved: (user: AuthUser) => void
  onError: (error: unknown, set: (message: string | null) => void) => void
}) {
  const { updateNickname, updateRanking } = useAuth()
  const current = profile.nickname ?? null
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState<'nickname' | 'ranking' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const check = useNicknameCheck(editing ? draft : '')
  const unchanged = draft.trim() === current
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (editing) inputRef.current?.focus()
  }, [editing])

  const saveNickname = async (event: FormEvent) => {
    event.preventDefault()
    if (unchanged) {
      setEditing(false)
      return
    }
    if (check.state !== 'ok') return
    setError(null)
    setPending('nickname')
    try {
      onSaved(await updateNickname(draft))
      setEditing(false)
      setSaved('닉네임을 저장했습니다.')
    } catch (e) {
      onError(e, setError)
    } finally {
      setPending(null)
    }
  }

  const toggleRanking = async () => {
    setError(null)
    setPending('ranking')
    try {
      const user = await updateRanking(!profile.rankingPublic)
      onSaved(user)
      setSaved(user.rankingPublic ? '랭킹 공개를 켰습니다.' : '랭킹 공개를 껐습니다.')
    } catch (e) {
      onError(e, setError)
    } finally {
      setPending(null)
    }
  }

  return (
    <Panel label="RANKING" title="닉네임과 랭킹">
      <dl className="grid gap-5 text-[15px]">
        <div>
          <dt className="text-text-muted">{editing ? <label htmlFor="profile-nickname">닉네임</label> : '닉네임'}</dt>
          <dd className="mt-1">
            {editing ? (
              <form onSubmit={saveNickname} className="flex flex-col gap-2">
                <input
                  ref={inputRef}
                  id="profile-nickname"
                  value={draft}
                  maxLength={12}
                  autoComplete="nickname"
                  onChange={(event) => setDraft(event.target.value)}
                  aria-describedby="profile-nickname-status"
                  aria-invalid={!unchanged && (check.state === 'invalid' || check.state === 'taken') ? true : undefined}
                  className={inputClass}
                />
                {unchanged ? (
                  <p id="profile-nickname-status" className="text-[13px] text-text-muted">
                    지금 쓰는 닉네임입니다.
                  </p>
                ) : (
                  <NicknameStatus id="profile-nickname-status" check={check} hint="2~12자 한글·영문·숫자·밑줄(_)" />
                )}
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" variant="primary" disabled={pending !== null || (!unchanged && check.state !== 'ok')}>
                    {pending === 'nickname' ? '저장 중…' : '저장'}
                  </Button>
                  <Button
                    disabled={pending !== null}
                    onClick={() => {
                      setEditing(false)
                      setError(null)
                    }}
                  >
                    취소
                  </Button>
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {current ? (
                  <span className="font-semibold text-text">{current}</span>
                ) : (
                  <span className="text-text-muted">아직 정하지 않았습니다</span>
                )}
                <Button
                  size="sm"
                  disabled={pending !== null}
                  onClick={() => {
                    setDraft(current ?? '')
                    setSaved(null)
                    setEditing(true)
                  }}
                >
                  {current ? '닉네임 변경' : '닉네임 정하기'}
                </Button>
              </div>
            )}
          </dd>
        </div>
        <div className="flex items-start justify-between gap-4">
          <div>
            <dt id="ranking-label" className="font-semibold text-text">
              랭킹 공개
            </dt>
            <dd id="ranking-desc" className="mt-1 text-[13px] leading-5 text-text-muted">
              켜면 닉네임과 티어가 랭킹 목록에 보이고, 티어 계산에 들어갑니다. 꺼도 내 MMR과 티어는 나에게만 보입니다.
              {!current && ' 닉네임을 먼저 정해 주세요.'}
            </dd>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={!!profile.rankingPublic}
            aria-labelledby="ranking-label"
            aria-describedby="ranking-desc"
            disabled={pending !== null || (!current && !profile.rankingPublic)}
            onClick={() => void toggleRanking()}
            className={cx(
              'relative mt-1 inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50',
              profile.rankingPublic ? 'bg-brand' : 'bg-line-strong',
            )}
          >
            <span
              aria-hidden
              className={cx(
                'inline-block size-5 rounded-full bg-white shadow transition-transform',
                profile.rankingPublic ? 'translate-x-6' : 'translate-x-1',
              )}
            />
          </button>
        </div>
      </dl>
      {error && (
        <p role="alert" className="mt-4 text-[14px] text-alert">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="mt-4 text-[14px] text-text">
          {saved}
        </p>
      )}
    </Panel>
  )
}
