import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { companyApi, type CompanyMember, type Inquiry } from '../../company/companyApi'
import { useLoad } from '../../data/consoleSessions'
import { Button, IconButton, Panel } from '../../components/ui'
import { ErrorState } from '../../components/ErrorState'
import { ConfirmModal } from './common'
import { ChevronRight, X } from 'lucide-react'
import { cx } from '../../components/cx'
import { queryKeys } from '../../data/queryKeys'
import { Loading } from './Loading'

const input = 'h-9 rounded-md border border-line-strong bg-panel px-3 text-[14px] text-text'
const empty = 'p-10 text-center text-[14px] text-text-muted'
const errorText = (error: unknown) => (error instanceof Error ? error.message : '요청을 처리하지 못했습니다.')

function Messages({ error, notice, className }: { error: string | null; notice: string | null; className?: string }) {
  return (
    <>
      {error && (
        <p role="alert" className={cx('rounded-md bg-alert/8 p-3 text-[14px] text-alert', className)}>
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className={cx('rounded-md bg-brand-dim p-3 text-[14px] text-text', className)}>
          {notice}
        </p>
      )}
    </>
  )
}

/** 처리된 문의는 X 로 숨긴다(서버에 저장, 모든 관리자에게 함께). 대기 중 문의는 처리해야 하므로 숨기지 않는다 */
export const isInquiryHidden = (i: Inquiry) => i.status !== 'PENDING' && !!i.dismissed

export function InquiryList() {
  const list = useLoad(queryKeys.companyInquiries, companyApi.inquiries)
  const [showHidden, setShowHidden] = useState(false)
  const hide = (id: number) => void act(() => companyApi.dismissInquiry(id))
  const unhide = (id: number) => void act(() => companyApi.restoreInquiry(id))
  const visible = (list.data ?? []).filter((i) => showHidden || !isInquiryHidden(i))
  const hiddenCount = (list.data ?? []).filter(isInquiryHidden).length
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  async function act(action: () => Promise<unknown>) {
    if (busy) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await action()
      setNotice('처리되었습니다.')
      list.reload()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Panel
      label="INQUIRIES"
      title="도입 문의"
      flush
      actions={
        hiddenCount > 0 && (
          <Button variant="ghost" size="sm" onClick={() => setShowHidden((v) => !v)}>
            {showHidden ? '숨긴 문의 감추기' : `숨긴 문의 ${hiddenCount}건 보기`}
          </Button>
        )
      }
    >
      <Messages error={error} notice={notice} className="mx-4 mt-4" />
      {list.error ? (
        <ErrorState compact className="m-4" message={list.error} onRetry={list.reload} />
      ) : list.loading ? (
        <Loading text="불러오는 중입니다." />
      ) : visible.length === 0 ? (
        <p className={empty}>{hiddenCount > 0 ? '새 문의가 없습니다.' : '문의가 없습니다.'}</p>
      ) : (
        <ul className="divide-y divide-line">
          {visible.map((inquiry) => (
            <InquiryRow
              key={inquiry.id}
              inquiry={inquiry}
              busy={busy}
              act={act}
              hidden={isInquiryHidden(inquiry)}
              onHide={() => hide(inquiry.id)}
              onUnhide={() => unhide(inquiry.id)}
            />
          ))}
        </ul>
      )}
    </Panel>
  )
}

function InquiryRow({
  inquiry,
  busy,
  act,
  hidden,
  onHide,
  onUnhide,
}: {
  inquiry: Inquiry
  busy: boolean
  act: (action: () => Promise<unknown>) => Promise<void>
  hidden: boolean
  onHide: () => void
  onUnhide: () => void
}) {
  const [file, setFile] = useState<File | null>(null)
  const pending = inquiry.status === 'PENDING'
  return (
    <li className={cx('flex flex-col gap-2 p-4 md:p-5', hidden && 'opacity-60')}>
      <div className="flex items-center gap-2">
        <h3 className="text-[15px] font-semibold text-text">{inquiry.companyName}</h3>
        <span className="inline-flex h-5 items-center rounded-full bg-panel-raised px-2 text-[12px] font-semibold text-text">
          {inquiry.status}
        </span>
        {/* 처리된(승인·거절) 문의만 숨길 수 있다. 서버에 저장되어 모든 관리자에게 함께 숨는다 */}
        {!pending &&
          (hidden ? (
            <Button variant="ghost" size="sm" disabled={busy} onClick={onUnhide} className="ml-auto">
              다시 보이기
            </Button>
          ) : (
            <IconButton label={`${inquiry.companyName} 문의 숨기기`} title="숨기기" disabled={busy} onClick={onHide} className="ml-auto">
              <X size={16} aria-hidden />
            </IconButton>
          ))}
      </div>
      <p className="text-[13px] text-text-muted">
        사업자 번호 {inquiry.businessNo} (진위 미확인) · {inquiry.contactName} · {inquiry.contactEmail}
      </p>
      {inquiry.message && <p className="text-[14px] leading-6 whitespace-pre-wrap text-text">{inquiry.message}</p>}
      <ul className="text-[13px] text-text-muted">
        {inquiry.members?.map((member, index) => (
          <li key={`${member.email}-${index}`}>
            {member.name} · {member.email} · {member.role}
          </li>
        ))}
      </ul>
      {pending && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            disabled={busy}
            variant="primary"
            onClick={() => {
              if (window.confirm('이 문의를 승인하시겠습니까?')) void act(() => companyApi.approve(inquiry.id))
            }}
          >
            승인
          </Button>
          <Button
            disabled={busy}
            onClick={() => {
              if (window.confirm('이 문의를 거절하시겠습니까?')) void act(() => companyApi.reject(inquiry.id))
            }}
          >
            거절
          </Button>
          <label htmlFor={`inquiry-file-${inquiry.id}`} className="ml-2 text-[14px] text-text-muted">
            명단 교체
          </label>
          <input
            id={`inquiry-file-${inquiry.id}`}
            type="file"
            accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="max-w-56 text-[14px]"
          />
          <Button
            disabled={busy || !file}
            onClick={() => {
              if (file) void act(() => companyApi.replaceMembers(inquiry.id, file))
            }}
          >
            명단 교체
          </Button>
        </div>
      )}
    </li>
  )
}

export function CompanyList() {
  const list = useLoad(queryKeys.adminCompanies, companyApi.companies)
  return (
    <Panel
      label="COMPANIES"
      title="회사 목록"
      flush
      actions={list.data && <span className="font-mono text-[13px] text-text-muted">{list.data.length.toLocaleString('ko-KR')}곳</span>}
    >
      {list.error ? (
        <ErrorState compact className="m-4" message={list.error} onRetry={list.reload} />
      ) : list.loading ? (
        <Loading text="불러오는 중입니다." />
      ) : list.data?.length === 0 ? (
        <p className={empty}>등록된 회사가 없습니다.</p>
      ) : (
        <ul className="divide-y divide-line">
          {list.data?.map((company) => (
            <li key={company.id}>
              <Link
                className="flex h-14 items-center gap-3 px-4 text-[15px] font-semibold text-text hover:bg-panel-raised"
                to={`/console/companies/${company.id}`}
              >
                <span className="min-w-0 flex-1 truncate">{company.name}</span>
                <ChevronRight size={16} className="text-text-faint" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

export function MemberRows({ members, reissue, busy }: { members: CompanyMember[]; reissue?: (id: number) => void; busy: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {members.map((member) => (
        <li key={member.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div>
            <p className="text-[14px] font-semibold text-text">{member.name}</p>
            <p className="font-mono text-[12px] text-text-muted">{member.email}</p>
            <p className="mt-1 text-[13px] text-text-muted">
              {member.role} · {member.status} · 이메일 {member.emailVerified ? '인증 완료' : '인증 필요'} · 비밀번호{' '}
              {member.passwordChangeRequired ? '변경 필요' : '변경 완료'} · 메일 {member.onboardingMailStatus}
            </p>
          </div>
          {reissue && (!member.emailVerified || member.passwordChangeRequired) && (
            <Button size="sm" disabled={busy} onClick={() => reissue(member.id)}>
              온보딩 재발급
            </Button>
          )}
        </li>
      ))}
    </ul>
  )
}

export function CompanyAccounts({ id }: { id: number }) {
  const detail = useLoad(queryKeys.adminCompany(id), () => companyApi.company(id))
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  async function act(action: () => Promise<unknown>, text: string) {
    if (busy) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await action()
      setNotice(text)
      detail.reload()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  function replace(event: FormEvent) {
    event.preventDefault()
    if (window.confirm('기존 매니저를 탈퇴 처리하고 새 매니저 계정을 생성합니다. 계속하시겠습니까?')) {
      void act(() => companyApi.replaceManager(id, name, email), '새 매니저 계정이 생성되었습니다. 활성화를 완료해야 이용할 수 있습니다.')
    }
  }
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Messages error={error} notice={notice} />
      <Panel label="MEMBERS" title="회사 정보 · 회원" flush>
        {detail.error ? (
          <ErrorState compact className="m-4" message={detail.error} onRetry={detail.reload} />
        ) : detail.loading ? (
          <Loading text="불러오는 중입니다." />
        ) : (
          detail.data && (
            <>
              <p className="border-b border-line bg-panel-raised px-4 py-2 text-[13px] text-text-muted">
                {detail.data.company.name} · 사업자 번호 {detail.data.company.businessNo} (진위 미확인)
              </p>
              {detail.data.members.length === 0 ? (
                <p className={empty}>회원이 없습니다.</p>
              ) : (
                <MemberRows
                  members={detail.data.members}
                  busy={busy}
                  reissue={(memberId) => {
                    if (window.confirm('임시 비밀번호와 인증 상태를 재발급하고 기존 세션을 무효화합니다. 계속하시겠습니까?'))
                      void act(() => companyApi.reissue(memberId), '온보딩 정보 재발급을 요청했습니다.')
                  }}
                />
              )}
            </>
          )
        )}
      </Panel>
      {!detail.error && !detail.loading && detail.data && (
        <>
          <Panel label="MANAGER" title="매니저 교체">
            <form className="flex flex-col gap-2" onSubmit={replace}>
              <p className="text-[13px] text-text-muted">기존 매니저는 탈퇴 처리되고 새 계정이 생성됩니다.</p>
              <label htmlFor="manager-name" className="text-[14px] text-text-muted">
                새 매니저 이름
              </label>
              <input id="manager-name" className={input} required value={name} onChange={(e) => setName(e.target.value)} />
              <label htmlFor="manager-email" className="text-[14px] text-text-muted">
                새 매니저 이메일
              </label>
              <input id="manager-email" type="email" className={input} required value={email} onChange={(e) => setEmail(e.target.value)} />
              <Button type="submit" disabled={busy} className="mt-2 self-end">
                매니저 교체
              </Button>
            </form>
          </Panel>
          <DeleteCompany id={id} name={detail.data.company.name} />
        </>
      )}
    </div>
  )
}

/** 회사 삭제: 회사 이름을 그대로 입력해야 누를 수 있다. 기록은 남고 멤버는 탈퇴 처리되어 같은 이메일로 다시 가입할 수 있다 */
function DeleteCompany({ id, name }: { id: number; name: string }) {
  const nav = useNavigate()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  function close() {
    if (busy) return
    setOpen(false)
    setTyped('')
    setError(null)
  }
  async function remove() {
    if (busy || typed.trim() !== name) return
    setBusy(true)
    setError(null)
    try {
      await companyApi.deleteCompany(id)
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminCompanies })
      nav('/console/companies', { replace: true })
    } catch (e) {
      setError(errorText(e))
      setBusy(false)
    }
  }
  return (
    <Panel label="DANGER" title="회사 삭제" bodyClassName="flex flex-col gap-3">
      <p className="text-[13px] leading-5 text-text-muted">
        진행 중인 회차가 있으면 삭제할 수 없습니다. 예정 회차는 취소되고(대상자에게 안내 메일), 회원은 모두 탈퇴 처리됩니다. 끝난 회차의
        결과와 감독 기록은 남습니다.
      </p>
      <Button variant="danger" onClick={() => setOpen(true)} className="self-end">
        회사 삭제
      </Button>
      {open && (
        <ConfirmModal
          title="회사를 삭제할까요?"
          danger
          confirm={busy ? '삭제하는 중' : '회사 삭제'}
          disabled={busy || typed.trim() !== name}
          onClose={close}
          onConfirm={() => void remove()}
          body={
            <div className="flex flex-col gap-3">
              <p className="text-text-muted">
                되돌릴 수 없습니다. 회원은 같은 이메일로 개인 회원이나 다른 회사 계정으로 다시 가입할 수 있습니다.
              </p>
              <label htmlFor="delete-company-name" className="text-sm text-text">
                확인을 위해 회사 이름 <b>{name}</b> 을 입력해 주세요.
              </label>
              <input
                id="delete-company-name"
                className={input}
                autoComplete="off"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
              />
              {error && (
                <p role="alert" className="text-alert">
                  {error}
                </p>
              )}
            </div>
          }
        />
      )}
    </Panel>
  )
}
