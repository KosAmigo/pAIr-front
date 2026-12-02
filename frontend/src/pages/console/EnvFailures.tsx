// 콘솔 "점검 미통과" 탭: 환경 점검에서 실패한 항목이 있는데도 입장한 응시자를 모아 보여 준다.
// 환경 점검 내용(점검 결과·안내 보내기)은 응시자 서랍이 아니라 이 탭에서만 본다. 회차 단계와 상관없이 행을 누르면 그 행 바로 아래에 연다
// (표 밑에 열면 응시자가 많을 때 누구 결과인지 놓치기 쉽다).
import { Fragment, useState } from 'react'
import { ChevronDown, MailCheck } from 'lucide-react'
import { cx } from '../../components/cx'
import { ErrorState } from '../../components/ErrorState'
import { type EnvCheckFailureView, type ParticipantView, type SessionSummary } from '../../consoleApi'
import { useEnvFailures } from '../../data/consoleSessions'
import EnvCheckCard from './EnvCheckCard'
import { fmtShort } from './format'
import { Loading } from './Loading'

const POLL_MS = 5000
const CHANNEL_LABEL = { WEBCAM: '웹캠', PHONE: '휴대폰' } as const

export default function EnvFailures({ s, participants }: { s: SessionSummary; participants: ParticipantView[] }) {
  const list = useEnvFailures(s.id)
  const [selected, setSelected] = useState<number | null>(null)
  const rows = list.data ?? []
  const chosen = selected == null ? undefined : participants.find((p) => p.id === selected)

  const open = (r: EnvCheckFailureView) => setSelected(selected === r.participantId ? null : r.participantId)

  if (list.error && !list.data) return <ErrorState compact message={list.error} onRetry={list.reload} />
  if (!list.data) return <Loading />

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-md border border-line bg-panel shadow-sm">
        <header className="flex items-center gap-2 border-b border-line px-4 py-3">
          <h2 className="text-[15px] font-semibold text-text">점검 미통과 입장자</h2>
          <span className="tnum font-mono text-[13px] text-text-muted">{rows.length}명</span>
          <span className="ml-auto text-[12px] text-text-faint">점검에서 실패한 항목이 있는데도 입장한 응시자입니다</span>
        </header>
        {rows.length === 0 ? (
          <p className="py-16 text-center text-[14px] text-text-muted">점검에 실패한 채 입장한 응시자가 없습니다.</p>
        ) : (
          <table className="w-full text-[14px]">
            <thead>
              <tr className="h-9 border-b border-line text-left">
                {['응시자', '실패한 항목', '입장', '안내', ''].map((h) => (
                  <th key={h} className="px-4 text-[13px] font-semibold text-text-muted">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const isOpen = selected === r.participantId
                return (
                <Fragment key={r.participantId}>
                <tr className={cx('border-b border-line align-top last:border-0', isOpen && 'bg-brand/5')}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-text">{r.name}</p>
                    <p className="font-mono text-[12px] text-text-muted">{r.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <ul className="flex flex-col gap-1">
                      {r.failed.map((f) => (
                        <li key={`${f.channel ?? ''}-${f.id}`} className="text-[13px]">
                          {f.channel && <span className="mr-1.5 rounded-sm bg-panel-raised px-1.5 py-0.5 text-[11px] font-semibold text-text-muted">{CHANNEL_LABEL[f.channel]}</span>}
                          <span className="font-semibold text-alert">{f.label}</span>
                          {f.detail && <span className="text-text-muted"> · {f.detail}</span>}
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className="tnum px-4 py-3 font-mono text-[13px] text-text">{fmtShort(r.enteredAt)}</td>
                  <td className="px-4 py-3 text-[13px]">
                    {r.noticeSent ? (
                      <span className="inline-flex items-center gap-1 text-signal">
                        <MailCheck size={14} aria-hidden /> 보냄
                      </span>
                    ) : (
                      <span className="text-text-faint">안 보냄</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => open(r)}
                      aria-label={`${r.name} 점검 결과 보기`}
                      aria-expanded={isOpen}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[13px] font-semibold text-brand hover:bg-panel-raised"
                    >
                      점검 결과 <ChevronDown size={14} aria-hidden className={cx('transition-transform duration-150', isOpen && 'rotate-180')} />
                    </button>
                  </td>
                </tr>
                {isOpen && chosen && (
                  <tr className="border-b border-line bg-panel-sunken last:border-0">
                    <td colSpan={5} className="p-3">
                      <EnvCheckCard session={s} p={chosen} pollMs={POLL_MS} />
                    </td>
                  </tr>
                )}
                </Fragment>
                )
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
