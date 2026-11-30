// MMR 랭킹 (GET /api/rankings): 위에 내 기록(MMR·티어·상위 %), 아래에 랭킹 공개 동의자의 순위.
// 비공개여도 내 기록은 나에게 보이고, 티어·상위 % 는 지금 경계값에 대어 본 참고값이다. 규칙은 pAIr-docs 설계/자가진단_MMR_동작.md
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Loader2, Trophy } from 'lucide-react'
import type { RankStatus, RankingMe, TierName } from '../api'
import { cx } from '../components/cx'
import { ErrorState } from '../components/ErrorState'
import { PageHeader, SelfShell } from '../components/SelfShell'
import { Button, ButtonLink, Panel } from '../components/ui'
import { errorMessage } from '../data/queryKeys'
import { rankingQuery, TIERS } from '../data/ranking'

const day = (iso: string) => {
  const d = new Date(iso)
  return `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`
}
/** 시즌은 다음 시즌 시작 직전에 끝나므로 마지막 날은 하루 전 */
const lastDay = (endsAt: string) => day(new Date(new Date(endsAt).getTime() - 1).toISOString())

export function TierBadge({ tier, size = 'sm' }: { tier: TierName; size?: 'sm' | 'lg' }) {
  const t = TIERS[tier]
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full border font-semibold text-text',
      size === 'lg' ? 'h-8 px-3 text-[15px]' : 'h-6 px-2 text-[13px]')} style={{ borderColor: t.color }}>
      <span aria-hidden className={cx('rounded-full', size === 'lg' ? 'size-2.5' : 'size-2')} style={{ background: t.color }} />
      {t.label}
    </span>
  )
}

function StatusLabel({ status, tier }: { status: RankStatus; tier: TierName | null }) {
  if (status === 'RANKED' && tier) return <TierBadge tier={tier} />
  if (status === 'PLACEMENT') return <span className="text-[13px] text-text-muted">배치 중</span>
  if (status === 'INACTIVE') return <span className="text-[13px] text-text-muted">시즌 미참여</span>
  return <span className="text-text-faint">—</span>
}

function MyRecord({ me, population }: { me: RankingMe; population: number }) {
  if (me.mmr == null) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-[15px] text-text-muted">아직 MMR에 반영된 응시가 없습니다. 과제를 처음 풀고 채점이 끝나면 MMR이 생깁니다.</p>
        <ButtonLink to="/tasks" variant="primary">과제 풀러 가기</ButtonLink>
      </div>
    )
  }
  const placing = me.ratedCount < me.placementNeeded
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
        <div>
          <p className="label">MMR</p>
          <p className="tnum font-mono text-[40px] leading-[44px] font-extrabold text-text">{me.mmr.toLocaleString('ko-KR')}</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <p className="label">TIER</p>
          {placing ? (
            <span className="text-[15px] font-semibold text-text">배치 중 <span className="tnum font-mono text-text-muted">{me.ratedCount}/{me.placementNeeded}</span></span>
          ) : me.tier ? <TierBadge tier={me.tier} size="lg" /> : <span className="text-text-muted">—</span>}
        </div>
        {!placing && me.topPercent != null && (
          <div>
            <p className="label">TOP</p>
            <p className="tnum text-[20px] font-bold text-text">상위 {me.topPercent}%</p>
          </div>
        )}
        {me.rank != null && (
          <div>
            <p className="label">RANK</p>
            <p className="tnum text-[20px] font-bold text-text">{me.rank.toLocaleString('ko-KR')}위</p>
          </div>
        )}
      </div>
      <ul className="flex flex-col gap-1 text-[13px] text-text-muted">
        {placing && <li>과제를 {me.placementNeeded - me.ratedCount}개 더 처음 풀면 배치가 끝나고 티어가 생깁니다.</li>}
        {!placing && me.status === 'INACTIVE' && <li>이번 시즌에 반영된 응시가 없어 티어 계산에서 빠져 있습니다. 위 티어는 참고값입니다.</li>}
        {!me.rankingPublic && (
          <li>
            랭킹 공개가 꺼져 있어 목록에 보이지 않습니다. 위 티어·상위 %는 참고값입니다.{' '}
            <Link to="/mypage" className="font-semibold text-brand hover:underline">마이페이지에서 공개하기</Link>
          </li>
        )}
        {population > 0 && <li>티어는 랭킹 공개·배치를 마치고 이번 시즌에 응시한 {population.toLocaleString('ko-KR')}명 사이의 위치로 정합니다.</li>}
        <li>MMR은 과제를 처음 풀 때만 바뀝니다. 같은 과제를 다시 풀거나 복기한 결과는 반영되지 않습니다.</li>
      </ul>
    </div>
  )
}

export default function Ranking() {
  const [page, setPage] = useState(0)
  const q = useQuery(rankingQuery(page))
  const data = q.data

  return (
    <SelfShell header={
      <PageHeader label="RANKING" title="랭킹">
        {data && (
          <span className="font-mono text-[13px] text-text-muted">
            {data.season.id > 0 ? `시즌 ${data.season.id} · ${lastDay(data.season.endsAt)}까지` : `시즌 1 시작 ${day(data.season.endsAt)}`}
          </span>
        )}
      </PageHeader>
    }>
      <div className="mx-auto flex w-full max-w-[960px] flex-col gap-5 px-4 py-8 sm:px-8">
        {q.error ? (
          <ErrorState message={errorMessage(q.error) ?? '랭킹을 불러오지 못했습니다.'} onRetry={() => void q.refetch()} />
        ) : !data ? (
          <p role="status" className="flex items-center gap-2 text-text-muted"><Loader2 size={18} className="animate-spin" aria-hidden /> 불러오는 중</p>
        ) : (
          <>
            {data.me && (
              <Panel label="MY RECORD" title="내 기록">
                <MyRecord me={data.me} population={data.population} />
              </Panel>
            )}

            <Panel label="LEADERBOARD" title="순위" flush
              actions={q.isFetching ? <Loader2 size={16} className="animate-spin text-brand" aria-label="불러오는 중" /> : undefined}>
              {data.entries.length === 0 ? (
                <p className="flex flex-col items-center gap-2 p-10 text-center text-[14px] text-text-muted">
                  <Trophy size={22} aria-hidden /> 아직 랭킹을 공개한 사람이 없습니다.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-[14px]">
                    <thead className="bg-panel-raised text-[13px] text-text-muted">
                      <tr>
                        <th scope="col" className="w-20 px-4 py-2 text-left font-normal">순위</th>
                        <th scope="col" className="px-3 py-2 text-left font-normal">닉네임</th>
                        <th scope="col" className="px-3 py-2 text-left font-normal">티어</th>
                        <th scope="col" className="px-3 py-2 text-right font-normal">MMR</th>
                        <th scope="col" className="px-4 py-2 text-right font-normal">반영 응시</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.entries.map((e) => (
                        <tr key={`${e.rank}-${e.nickname}`} aria-current={e.me ? 'true' : undefined}
                          className={cx('border-t border-line', e.me && 'bg-brand-dim')}>
                          <td className="tnum px-4 py-2.5 font-mono font-semibold text-text">{e.rank}</td>
                          <th scope="row" className="px-3 py-2.5 text-left font-semibold text-text">
                            {e.nickname}{e.me && <span className="ml-2 text-[12px] font-normal text-brand">나</span>}
                          </th>
                          <td className="px-3 py-2.5"><StatusLabel status={e.status} tier={e.tier} /></td>
                          <td className="tnum px-3 py-2.5 text-right font-mono font-semibold text-text">{e.mmr.toLocaleString('ko-KR')}</td>
                          <td className="tnum px-4 py-2.5 text-right text-text-muted">{e.ratedCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            {data.totalPages > 1 && (
              <nav aria-label="페이지" className="flex items-center justify-center gap-3">
                <Button variant="ghost" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft size={16} aria-hidden /> 이전
                </Button>
                <span className="tnum text-[14px] text-text-muted">{data.page + 1} / {data.totalPages}</span>
                <Button variant="ghost" disabled={page + 1 >= data.totalPages} onClick={() => setPage((p) => p + 1)}>
                  다음 <ChevronRight size={16} aria-hidden />
                </Button>
              </nav>
            )}
            <p className="text-[12px] text-text-muted">
              목록에는 마이페이지에서 랭킹 공개를 켠 사람만 보입니다. 시즌은 3주이고, 새 시즌이 시작되면 MMR이 1500 쪽으로 절반만큼 돌아갑니다. 티어는 하루에 한 번 다시 정합니다.
            </p>
          </>
        )}
      </div>
    </SelfShell>
  )
}
