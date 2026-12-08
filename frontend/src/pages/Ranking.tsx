// MMR 랭킹 (GET /api/rankings): 위에 내 기록(MMR·티어·상위 %), 아래에 랭킹 공개 동의자의 순위.
// 비공개여도 내 기록은 나에게 보이고, 티어·상위 % 는 지금 경계값에 대어 본 참고값이다. 규칙은 pAIr-docs 설계/자가진단_MMR_동작.md
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Pagination } from '../components/Pagination'
import { Link, useSearchParams } from 'react-router-dom'
import { Loader2, Trophy } from 'lucide-react'
import type { RankStatus, RankingMe, TierName } from '../api'
import { cx } from '../components/cx'
import { ErrorState } from '../components/ErrorState'
import { PageHeader, SelfShell } from '../components/SelfShell'
import { ButtonLink, Panel } from '../components/ui'
import { errorMessage } from '../data/queryKeys'
import { TierIcon } from '../components/TierIcon'
import { rankingQuery, rankingSeasonsQuery, seasonRankingQuery, taskListQuery, taskRankingQuery, TIERS } from '../data/ranking'
import { Select } from '../components/Select'

const day = (iso: string) => {
  const d = new Date(iso)
  return `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`
}
/** 시즌은 다음 시즌 시작 직전에 끝나므로 마지막 날은 하루 전 */
const lastDay = (endsAt: string) => day(new Date(new Date(endsAt).getTime() - 1).toISOString())

/** 순위 표 한 칸의 티어: 아이콘과 이름 */
export function TierBadge({ tier }: { tier: TierName }) {
  const t = TIERS[tier]
  return (
    <span
      className="inline-flex h-8 items-center gap-1.5 rounded-full border pl-0.5 pr-2.5 text-[13px] font-semibold text-text"
      style={{ borderColor: t.color }}
    >
      <TierIcon tier={tier} size={28} decorative />
      {t.label}
    </span>
  )
}

/** 내 기록, 시즌 결과의 큰 티어 표시. tier 가 없으면 회색 원석과 note(예: 배치 중 2/5) */
function TierHero({ tier, note }: { tier: TierName | null; note?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <TierIcon tier={tier} size={88} animated={!!tier} decorative />
      <div>
        <p className="label">TIER</p>
        <p className="text-[24px] leading-8 font-extrabold tracking-[-0.02em] text-text">{tier ? TIERS[tier].label : '배치 중'}</p>
        {note && <p className="tnum font-mono text-[13px] text-text-muted">{note}</p>}
      </div>
    </div>
  )
}

function StatusLabel({ status, tier }: { status: RankStatus; tier: TierName | null }) {
  if (status === 'RANKED' && tier) return <TierBadge tier={tier} />
  if (status === 'PLACEMENT') return <span className="text-[13px] text-text-muted">배치 중</span>
  if (status === 'INACTIVE') return <span className="text-[13px] text-text-muted">시즌 미참여</span>
  return <span className="text-text-faint">—</span>
}

function MyRecord({ me, population, rewards }: { me: RankingMe; population: number; rewards?: Partial<Record<TierName, number>> }) {
  if (me.mmr == null) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-[15px] text-text-muted">아직 MMR에 반영된 응시가 없습니다. 과제를 처음 풀고 채점이 끝나면 MMR이 생깁니다.</p>
        <ButtonLink to="/tasks" variant="primary">
          과제 풀러 가기
        </ButtonLink>
      </div>
    )
  }
  const placing = me.ratedCount < me.placementNeeded
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
        {placing ? (
          <TierHero tier={null} note={`${me.ratedCount}/${me.placementNeeded}`} />
        ) : me.tier ? (
          <TierHero tier={me.tier} />
        ) : (
          <div className="flex flex-col gap-1.5">
            <p className="label">TIER</p>
            <span className="text-text-muted">—</span>
          </div>
        )}
        <div>
          <p className="label">MMR</p>
          <p className="tnum font-mono text-[40px] leading-[44px] font-extrabold text-text">{me.mmr.toLocaleString('ko-KR')}</p>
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
        {!placing && me.status === 'INACTIVE' && (
          <li>이번 시즌에 반영된 응시가 없어 티어 계산에서 빠져 있습니다. 위 티어는 참고값입니다.</li>
        )}
        {!me.rankingPublic && (
          <li>
            랭킹 공개가 꺼져 있어 목록에 보이지 않습니다. 위 티어·상위 %는 참고값입니다.{' '}
            <Link to="/mypage" className="font-semibold text-brand hover:underline">
              마이페이지에서 공개하기
            </Link>
          </li>
        )}
        {population > 0 && (
          <li>티어는 랭킹 공개·배치를 마치고 이번 시즌에 응시한 {population.toLocaleString('ko-KR')}명 사이의 위치로 정합니다.</li>
        )}
        {me.status === 'RANKED' && me.rank != null && me.tier && (rewards?.[me.tier] ?? 0) > 0 && (
          <li className="font-semibold text-text">
            이대로 시즌이 끝나면 {TIERS[me.tier].label} 보상 {rewards?.[me.tier]} 크레딧을 받습니다.
          </li>
        )}
        <li>MMR은 과제를 처음 풀 때만 바뀝니다. 같은 과제를 다시 풀거나 복기한 결과는 반영되지 않습니다.</li>
      </ul>
    </div>
  )
}

/** 종합(MMR) 랭킹 탭 */
function MmrRanking() {
  const [page, setPage] = useState(0)
  const q = useQuery(rankingQuery(page))
  const data = q.data

  return (
    <>
      {q.error ? (
        <ErrorState message={errorMessage(q.error) ?? '랭킹을 불러오지 못했습니다.'} onRetry={() => void q.refetch()} />
      ) : !data ? (
        <p role="status" className="flex items-center gap-2 text-text-muted">
          <Loader2 size={18} className="animate-spin" aria-hidden /> 불러오는 중
        </p>
      ) : (
        <>
          {data.me && (
            <Panel label="MY RECORD" title="내 기록">
              <MyRecord me={data.me} population={data.population} rewards={data.tierRewards} />
            </Panel>
          )}

          <Panel
            label="LEADERBOARD"
            title="순위"
            flush
            actions={q.isFetching ? <Loader2 size={16} className="animate-spin text-brand" aria-label="불러오는 중" /> : undefined}
          >
            {data.entries.length === 0 ? (
              <p className="flex flex-col items-center gap-2 p-10 text-center text-[14px] text-text-muted">
                <Trophy size={22} aria-hidden /> 아직 랭킹을 공개한 사람이 없습니다.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-[14px]">
                  <thead className="bg-panel-raised text-[13px] text-text-muted">
                    <tr>
                      <th scope="col" className="w-20 px-4 py-2 text-left font-normal">
                        순위
                      </th>
                      <th scope="col" className="px-3 py-2 text-left font-normal">
                        닉네임
                      </th>
                      <th scope="col" className="px-3 py-2 text-left font-normal">
                        티어
                      </th>
                      <th scope="col" className="px-3 py-2 text-right font-normal">
                        MMR
                      </th>
                      <th scope="col" className="px-4 py-2 text-right font-normal">
                        반영 응시
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.entries.map((e) => (
                      <tr
                        key={`${e.rank}-${e.nickname}`}
                        aria-current={e.me ? 'true' : undefined}
                        className={cx('border-t border-line', e.me && 'bg-brand-dim')}
                      >
                        <td className="tnum px-4 py-2.5 font-mono font-semibold text-text">{e.rank}</td>
                        <th scope="row" className="px-3 py-2.5 text-left font-semibold text-text">
                          {e.nickname}
                          {e.me && <span className="ml-2 text-[12px] font-normal text-brand">나</span>}
                        </th>
                        <td className="px-3 py-2.5">
                          <StatusLabel status={e.status} tier={e.tier} />
                        </td>
                        <td className="tnum px-3 py-2.5 text-right font-mono font-semibold text-text">{e.mmr.toLocaleString('ko-KR')}</td>
                        <td className="tnum px-4 py-2.5 text-right text-text-muted">{e.ratedCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Pagination page={page} totalPages={data.totalPages} onChange={setPage} label="랭킹 페이지" />
          <p className="text-[12px] text-text-muted">
            목록에는 마이페이지에서 랭킹 공개를 켠 사람만 보입니다. 시즌은 3주이고, 새 시즌이 시작되면 MMR이 1500 쪽으로 절반만큼
            돌아갑니다. 티어는 하루에 한 번 다시 정합니다.
          </p>
          {data.tierRewards && Object.keys(data.tierRewards).length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-text-muted">
              <span>시즌 보상(랭킹 공개 + 배치 완료로 순위가 있는 사람, 시즌이 끝날 때 한 번)</span>
              {(Object.keys(TIERS) as TierName[])
                .filter((t) => (data.tierRewards?.[t] ?? 0) > 0)
                .map((t) => (
                  <span key={t} className="inline-flex items-center gap-1 whitespace-nowrap">
                    <TierIcon tier={t} size={24} decorative />
                    {TIERS[t].label} <span className="tnum font-semibold text-text">{data.tierRewards?.[t]}</span>
                  </span>
                ))}
              <span>크레딧</span>
            </div>
          )}
        </>
      )}
    </>
  )
}

const when = (iso: string) => {
  const d = new Date(iso)
  return `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`
}

/** 과제별 최고점 랭킹 탭: 과제를 골라 이번 시즌 최고점 순위를 본다(재응시·복기 포함, 티어 없음) */
function TaskRanking({ taskId, onTask, season }: { taskId: string; onTask: (id: string) => void; season: number | null }) {
  const seasonLabel = season == null ? '이번 시즌' : `시즌 ${season}`
  const [page, setPage] = useState(0)
  const list = useQuery(taskListQuery)
  const options = (list.data ?? []).map((t) => ({ value: t.id, label: t.title }))
  const current = taskId || options[0]?.value || ''
  const q = useQuery(taskRankingQuery(current, page, season))
  const data = q.data
  const failed = list.error ?? q.error

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[14px] font-semibold text-text">과제</span>
        {options.length > 0 && (
          <Select
            value={current}
            options={options}
            ariaLabel="과제 고르기"
            className="min-w-[280px]"
            onChange={(v) => {
              setPage(0)
              onTask(String(v))
            }}
          />
        )}
      </div>
      {failed ? (
        <ErrorState
          message={errorMessage(failed) ?? '과제 랭킹을 불러오지 못했습니다.'}
          onRetry={() => {
            void list.refetch()
            void q.refetch()
          }}
        />
      ) : !data ? (
        <p role="status" className="flex items-center gap-2 text-text-muted">
          <Loader2 size={18} className="animate-spin" aria-hidden /> 불러오는 중
        </p>
      ) : (
        <>
          <Panel label="MY BEST" title="이 과제 내 기록">
            {data.me ? (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
                  <div>
                    <p className="label">BEST</p>
                    <p className="tnum font-mono text-[40px] leading-[44px] font-extrabold text-text">
                      {data.me.best}
                      <span className="text-[18px] text-text-muted">점</span>
                    </p>
                  </div>
                  {data.me.rank != null && (
                    <div>
                      <p className="label">RANK</p>
                      <p className="tnum text-[20px] font-bold text-text">
                        {data.me.rank}위 <span className="text-[14px] font-normal text-text-muted">/ {data.participants}명</span>
                      </p>
                    </div>
                  )}
                  {data.me.topPercent != null && (
                    <div>
                      <p className="label">TOP</p>
                      <p className="tnum text-[20px] font-bold text-text">상위 {data.me.topPercent}%</p>
                    </div>
                  )}
                  <div>
                    <p className="label">TRIES</p>
                    <p className="tnum text-[20px] font-bold text-text">
                      {data.me.attempts}회 <span className="text-[14px] font-normal text-text-muted">(복기 {data.me.reviews})</span>
                    </p>
                  </div>
                </div>
                <ul className="flex flex-col gap-1 text-[13px] text-text-muted">
                  <li>
                    {seasonLabel} 이 과제에서 낸 최고 점수입니다. 다시 풀거나 복기해서 점수가 오르면 순위도 오릅니다(MMR과 달리 모두 반영).
                  </li>
                  {!data.me.rankingPublic && (
                    <li>
                      랭킹 공개가 꺼져 있어 목록에 보이지 않습니다. 상위 %는 참고값입니다.{' '}
                      <Link to="/mypage" className="font-semibold text-brand hover:underline">
                        마이페이지에서 공개하기
                      </Link>
                    </li>
                  )}
                </ul>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-[15px] text-text-muted">{seasonLabel}에 이 과제를 푼 기록이 없습니다.</p>
                <ButtonLink to="/tasks" variant="primary">
                  과제 풀러 가기
                </ButtonLink>
              </div>
            )}
          </Panel>

          <Panel
            label="LEADERBOARD"
            title={`${data.title} 순위`}
            flush
            actions={q.isFetching ? <Loader2 size={16} className="animate-spin text-brand" aria-label="불러오는 중" /> : undefined}
          >
            {data.entries.length === 0 ? (
              <p className="flex flex-col items-center gap-2 p-10 text-center text-[14px] text-text-muted">
                <Trophy size={22} aria-hidden /> {seasonLabel}에 이 과제 기록을 공개한 사람이 없습니다.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-[14px]">
                  <thead className="bg-panel-raised text-[13px] text-text-muted">
                    <tr>
                      <th scope="col" className="w-20 px-4 py-2 text-left font-normal">
                        순위
                      </th>
                      <th scope="col" className="px-3 py-2 text-left font-normal">
                        닉네임
                      </th>
                      <th scope="col" className="px-3 py-2 text-right font-normal">
                        최고 점수
                      </th>
                      <th scope="col" className="px-3 py-2 text-right font-normal">
                        복기
                      </th>
                      <th scope="col" className="px-4 py-2 text-right font-normal">
                        기록 갱신
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.entries.map((e) => (
                      <tr
                        key={`${e.rank}-${e.nickname}`}
                        aria-current={e.me ? 'true' : undefined}
                        className={cx('border-t border-line', e.me && 'bg-brand-dim')}
                      >
                        <td className="tnum px-4 py-2.5 font-mono font-semibold text-text">{e.rank}</td>
                        <th scope="row" className="px-3 py-2.5 text-left font-semibold text-text">
                          {e.nickname}
                          {e.me && <span className="ml-2 text-[12px] font-normal text-brand">나</span>}
                        </th>
                        <td className="tnum px-3 py-2.5 text-right font-mono font-semibold text-text">{e.best}점</td>
                        <td className="tnum px-3 py-2.5 text-right text-text-muted">{e.reviews > 0 ? `${e.reviews}회` : '—'}</td>
                        <td className="tnum px-4 py-2.5 text-right text-text-muted">{when(e.achievedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Pagination page={page} totalPages={data.totalPages} onChange={setPage} label="과제 랭킹 페이지" />
          <p className="text-[12px] text-text-muted">
            과제마다 그 시즌에 채점된 응시 중 사람마다 가장 높은 점수로 줄 세웁니다. 점수가 같으면 공동 순위입니다. 티어는 종합(MMR)
            랭킹에만 있습니다.
          </p>
        </>
      )}
    </>
  )
}

/** 끝난 시즌의 종합 최종 순위 (시즌이 끝날 때 저장한 결과) */
function PastSeasonRanking({ season }: { season: number }) {
  const [page, setPage] = useState(0)
  const q = useQuery(seasonRankingQuery(season, page))
  const data = q.data
  if (q.error) return <ErrorState message={errorMessage(q.error) ?? '시즌 결과를 불러오지 못했습니다.'} onRetry={() => void q.refetch()} />
  if (!data)
    return (
      <p role="status" className="flex items-center gap-2 text-text-muted">
        <Loader2 size={18} className="animate-spin" aria-hidden /> 불러오는 중
      </p>
    )
  return (
    <>
      <Panel label="SEASON RESULT" title={`시즌 ${season} 내 결과`}>
        {data.me ? (
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <TierHero tier={data.me.tier} />
            <div>
              <p className="label">FINAL MMR</p>
              <p className="tnum font-mono text-[40px] leading-[44px] font-extrabold text-text">{data.me.mmr.toLocaleString('ko-KR')}</p>
            </div>
            <div>
              <p className="label">RANK</p>
              <p className="tnum text-[20px] font-bold text-text">
                {data.me.rank != null ? `${data.me.rank}위 / ${data.participants}명` : '순위 없음'}
              </p>
            </div>
            <div>
              <p className="label">REWARD</p>
              <p className="tnum text-[20px] font-bold text-text">{data.me.rewardCredits ? `${data.me.rewardCredits} 크레딧` : '없음'}</p>
            </div>
          </div>
        ) : (
          <p className="text-[15px] text-text-muted">시즌 {season}에는 MMR에 반영된 응시가 없습니다.</p>
        )}
      </Panel>
      <Panel
        label="FINAL STANDINGS"
        title={`시즌 ${season} 최종 순위`}
        flush
        actions={q.isFetching ? <Loader2 size={16} className="animate-spin text-brand" aria-label="불러오는 중" /> : undefined}
      >
        {data.entries.length === 0 ? (
          <p className="flex flex-col items-center gap-2 p-10 text-center text-[14px] text-text-muted">
            <Trophy size={22} aria-hidden /> 공개된 순위가 없습니다.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-[14px]">
              <thead className="bg-panel-raised text-[13px] text-text-muted">
                <tr>
                  <th scope="col" className="w-20 px-4 py-2 text-left font-normal">
                    순위
                  </th>
                  <th scope="col" className="px-3 py-2 text-left font-normal">
                    닉네임
                  </th>
                  <th scope="col" className="px-3 py-2 text-left font-normal">
                    티어
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">
                    최종 MMR
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-normal">
                    반영 응시
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.entries.map((e) => (
                  <tr
                    key={`${e.rank}-${e.nickname}`}
                    aria-current={e.me ? 'true' : undefined}
                    className={cx('border-t border-line', e.me && 'bg-brand-dim')}
                  >
                    <td className="tnum px-4 py-2.5 font-mono font-semibold text-text">{e.rank}</td>
                    <th scope="row" className="px-3 py-2.5 text-left font-semibold text-text">
                      {e.nickname}
                      {e.me && <span className="ml-2 text-[12px] font-normal text-brand">나</span>}
                    </th>
                    <td className="px-3 py-2.5">{e.tier ? <TierBadge tier={e.tier} /> : <span className="text-text-faint">—</span>}</td>
                    <td className="tnum px-3 py-2.5 text-right font-mono font-semibold text-text">{e.mmr.toLocaleString('ko-KR')}</td>
                    <td className="tnum px-4 py-2.5 text-right text-text-muted">{e.ratedCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Pagination page={page} totalPages={data.totalPages} onChange={setPage} label="시즌 순위 페이지" />
      <p className="text-[12px] text-text-muted">
        시즌이 끝날 때 저장한 결과입니다. 순위는 그때 랭킹 공개와 배치를 마친 사람 사이의 위치입니다.
      </p>
    </>
  )
}

type Tab = 'mmr' | 'task'

export default function Ranking() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'task' ? 'task' : 'mmr'
  const taskId = params.get('task') ?? ''
  const seasonParam = params.get('season')
  const picked = seasonParam != null && /^\d+$/.test(seasonParam) ? Number(seasonParam) : null
  // 시즌 표시는 종합 랭킹 응답에서 읽는다(두 탭이 같은 시즌)
  const season = useQuery(rankingQuery(0)).data?.season
  const past = useQuery(rankingSeasonsQuery).data ?? []
  const go = (next: Tab, task?: string, nextSeason: number | null = picked) => {
    const p = new URLSearchParams()
    if (next === 'task') {
      p.set('tab', 'task')
      const t = task ?? taskId
      if (t) p.set('task', t)
    }
    if (nextSeason != null) p.set('season', String(nextSeason))
    setParams(p, { replace: true })
  }
  const seasonOptions = [
    { value: 'now', label: season && season.id > 0 ? `이번 시즌 (시즌 ${season.id})` : '이번 시즌' },
    ...past.map((p) => ({ value: String(p.id), label: `시즌 ${p.id} (${day(p.startsAt)}~${lastDay(p.endsAt)})` })),
  ]

  return (
    <SelfShell
      header={
        <PageHeader label="RANKING" title="랭킹">
          {season && (
            <span className="font-mono text-[13px] text-text-muted">
              {season.id > 0 ? `시즌 ${season.id} · ${lastDay(season.endsAt)}까지` : `시즌 1 시작 ${day(season.endsAt)}`}
            </span>
          )}
        </PageHeader>
      }
    >
      <div className="mx-auto flex w-full max-w-[960px] flex-col gap-5 px-4 py-8 sm:px-8">
        <div role="tablist" aria-label="랭킹 종류" className="flex gap-1">
          {(
            [
              ['mmr', '종합 (MMR)'],
              ['task', '과제별 최고점'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => go(key)}
              className={cx(
                'h-9 rounded-full border px-4 text-[14px] font-semibold transition-colors',
                tab === key ? 'border-brand bg-brand-dim text-brand' : 'border-line text-text-muted hover:text-text',
              )}
            >
              {label}
            </button>
          ))}
          {past.length > 0 ? (
            <Select
              value={picked == null ? 'now' : String(picked)}
              options={seasonOptions}
              ariaLabel="시즌 고르기"
              className="ml-auto min-w-[220px]"
              onChange={(v) => go(tab, undefined, v === 'now' ? null : Number(v))}
            />
          ) : (
            season &&
            season.id > 0 && (
              <span className="ml-auto self-center text-[12px] text-text-muted">
                지난 시즌 결과는 시즌이 끝나면({day(season.endsAt)}부터) 볼 수 있습니다.
              </span>
            )
          )}
        </div>
        {tab === 'mmr' ? (
          picked == null ? (
            <MmrRanking />
          ) : (
            <PastSeasonRanking season={picked} />
          )
        ) : (
          <TaskRanking taskId={taskId} season={picked} onTask={(id) => go('task', id)} />
        )}
      </div>
    </SelfShell>
  )
}
