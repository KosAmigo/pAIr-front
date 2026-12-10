import { Link, useNavigate, useParams } from 'react-router-dom'
import { Building, Building2, ChevronRight, CircleAlert, Inbox } from 'lucide-react'
import { cx } from '../../components/cx'
import { useConsoleCrumbs } from '../../components/consoleCrumbs'
import { ErrorState } from '../../components/ErrorState'
import { GradientText } from '../../components/fx'
import { Panel } from '../../components/ui'
import { CompanyAccounts, CompanyList, InquiryList, isInquiryHidden } from './CompanyAdministration'
import { ConsoleHero } from './ConsoleHero'
import { ConsoleSummary, SUMMARY_TONE } from './ConsoleSummary'
import { consoleApi } from '../../consoleApi'
import { companyApi } from '../../company/companyApi'
import { companyLabel, PHASE_LABEL, taskTitlesOf, useLoad, useTaskMap } from '../../data/consoleSessions'
import { queryKeys } from '../../data/queryKeys'
import { fmtHm, fmtShort } from './format'
import { Loading } from './Loading'

export default function ConsoleCompanies() {
  const inquiries = useLoad(queryKeys.companyInquiries, companyApi.inquiries)
  const companies = useLoad(queryKeys.adminCompanies, companyApi.companies)
  const open = (inquiries.data ?? []).filter((i) => !isInquiryHidden(i)).length
  const pending = (inquiries.data ?? []).filter((i) => i.status === 'PENDING').length
  const loading = (inquiries.data == null && !inquiries.error) || (companies.data == null && !companies.error)
  const next = loading
    ? '도입 문의와 회사를 불러오는 중이에요.'
    : pending > 0
      ? `새 도입 문의 ${pending}개가 승인을 기다려요. 확인하고 처리하세요.`
      : '처리할 도입 문의가 없어요.'
  return (
    <div className="flex flex-col gap-6 px-8 pt-6 pb-12">
      <ConsoleSummary
        label="회사 요약"
        eyebrow="COMPANIES"
        title={
          <>
            도입 문의와 <GradientText>회사</GradientText>를 관리해요
          </>
        }
        description={next}
        tilesLabel="회사 현황"
        loading={loading}
        tiles={[
          {
            key: 'inquiries',
            label: '도입 문의',
            icon: Inbox,
            tone: pending > 0 ? SUMMARY_TONE.caution : SUMMARY_TONE.plain,
            value: open,
            unit: '개',
            sub: pending > 0 ? '승인을 기다려요' : '숨긴 문의는 빼요',
            pulse: pending > 0,
          },
          {
            key: 'companies',
            label: '회사',
            icon: Building,
            tone: SUMMARY_TONE.brand,
            value: companies.data?.length ?? 0,
            unit: '개',
            sub: '도입한 회사',
          },
        ]}
      />
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <InquiryList />
        <CompanyList />
      </div>
    </div>
  )
}

export function ConsoleCompanyDetail() {
  const { companyId } = useParams()
  const id = Number(companyId)
  if (!Number.isInteger(id) || id <= 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-32 text-center">
        <CircleAlert size={28} className="text-text-faint" aria-hidden />
        <p className="text-[15px] text-text-muted">찾을 수 없는 회사입니다.</p>
        <Link to="/console/companies" className="text-[14px] font-semibold text-brand hover:underline">
          회사 목록으로
        </Link>
      </div>
    )
  }
  return <CompanyDetail key={id} id={id} />
}

function CompanyDetail({ id }: { id: number }) {
  // 회사 이름은 회원 칸(CompanyAccounts)과 같은 키로 받아 요청을 한 번만 한다. 회사 번호는 화면에 내지 않는다
  const company = useLoad(queryKeys.adminCompany(id), () => companyApi.company(id))
  const title = companyLabel(company.data?.company.name)
  useConsoleCrumbs([title])
  const nav = useNavigate()
  const list = useLoad(queryKeys.companySessions(id), () => consoleApi.sessions(id))
  const tasks = useTaskMap()
  const sessions = [...(list.data ?? [])].sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))

  return (
    <>
      <div className="px-4 pt-6 md:px-8">
        <ConsoleHero
          label="회사 요약"
          badge={
            <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-stage-raised px-2.5 text-[13px] font-semibold text-stage-muted">
              <Building2 size={14} aria-hidden /> COMPANY
            </span>
          }
          title={title}
          meta={<span className="font-sans">회사 회원 및 회차 관리</span>}
          stats={list.data ? [{ label: 'SESSIONS', value: sessions.length, unit: '회' }] : []}
        />
      </div>
      <div className="grid items-start gap-6 p-4 md:p-8 xl:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
        <CompanyAccounts id={id} />

        <Panel
          label="SESSIONS"
          title="회차"
          flush
          className="min-w-0"
          actions={list.data && <span className="tnum font-mono text-[12px] text-text-muted">{sessions.length}개</span>}
        >
          {list.error ? (
            <ErrorState compact className="m-4" message={list.error} onRetry={list.reload} />
          ) : list.loading ? (
            <Loading text="회차를 불러오는 중" />
          ) : sessions.length === 0 ? (
            <p className="p-10 text-center text-[14px] text-text-muted">아직 연 회차가 없습니다.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-[14px]">
                <thead className="bg-panel-raised text-[13px] text-text-muted">
                  <tr>
                    {['회차', '과제', '일시', '상태'].map((h) => (
                      <th key={h} scope="col" className="px-4 py-2 text-left font-normal">
                        {h}
                      </th>
                    ))}
                    <td />
                  </tr>
                </thead>
                <tbody className="fx-rows">
                  {sessions.map((s) => (
                    <tr
                      key={s.id}
                      onClick={() => nav(`/console/sessions/${s.id}`)}
                      className="h-14 cursor-pointer border-t border-line hover:bg-panel-raised"
                    >
                      <td className="px-4 py-2">
                        {/* 키보드로도 열 수 있게 버튼으로 둔다. 누르면 행의 onClick 으로 올라간다 */}
                        <button type="button" className="text-left text-[15px] font-semibold text-text">
                          {s.title}
                        </button>
                      </td>
                      <td className="px-4 text-text-muted">{taskTitlesOf(tasks.map, s.taskIds)}</td>
                      <td className="tnum px-4 font-mono text-[13px] whitespace-nowrap text-text-muted">
                        {fmtShort(s.startsAt)} – {fmtHm(s.endsAt)}
                      </td>
                      <td className="px-4 whitespace-nowrap">
                        <span
                          className={cx(
                            'inline-flex items-center gap-2',
                            s.phase === 'LIVE' ? 'font-semibold text-alert' : s.phase === 'UPCOMING' ? 'text-info' : 'text-text-muted',
                          )}
                        >
                          {s.phase === 'LIVE' && <i className="rec-pulse size-2 rounded-full bg-alert" aria-hidden />}
                          {PHASE_LABEL[s.phase]}
                        </span>
                      </td>
                      <td className="w-10 px-2">
                        <ChevronRight size={16} className="text-text-faint" aria-hidden />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </>
  )
}
