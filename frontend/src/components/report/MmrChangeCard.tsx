// 리포트의 MMR 변화 카드 (GET /api/attempts/{id}/rating). 반영됐으면 전후 MMR·기대 점수 대비 실제 점수,
// 반영되지 않았으면 이유(재응시·복기)를 보여 준다. MMR 대상이 아닌 응시(실전 등)는 그리지 않는다.
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowRight, Loader2, TrendingDown, TrendingUp } from 'lucide-react'
import type { AttemptRating } from '../../api'
import { attemptRatingQuery } from '../../data/ranking'
import { cx } from '../cx'
import { Panel } from '../ui'

const num = (n: number) => n.toLocaleString('ko-KR')
const pts = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}점`

function Applied({ r }: { r: AttemptRating & { status: 'APPLIED' } }) {
  const up = (r.delta ?? 0) >= 0
  const diff = Math.round(((r.score ?? 0) - (r.expected ?? 0)) * 10) / 10
  const placing = (r.placementCount ?? 0) <= r.placementNeeded
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="tnum font-mono text-[22px] text-text-muted">{num(r.before ?? 0)}</span>
        <ArrowRight size={20} className="text-text-faint" aria-hidden />
        <span className="tnum font-mono text-[34px] leading-10 font-extrabold text-text">{num(r.after ?? 0)}</span>
        <span
          className={cx(
            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[15px] font-bold',
            up ? 'bg-signal/10 text-signal' : 'bg-alert/10 text-alert',
          )}
        >
          {up ? <TrendingUp size={16} aria-hidden /> : <TrendingDown size={16} aria-hidden />}
          {up ? '+' : ''}
          {r.delta}
        </span>
      </div>
      <p className="text-[15px] leading-6 text-text">
        이 과제에서 기대 점수는 <b className="tnum">{pts(r.expected ?? 0)}</b>, 실제 점수는 <b className="tnum">{pts(r.score ?? 0)}</b>
        입니다.{' '}
        {diff === 0
          ? '기대만큼 받아 MMR이 거의 그대로입니다.'
          : diff > 0
            ? `기대보다 ${pts(diff)} 높아 MMR이 올랐습니다.`
            : `기대보다 ${pts(-diff)} 낮아 MMR이 내려갔습니다.`}
      </p>
      <ul className="flex flex-col gap-1 text-[13px] text-text-muted">
        {placing && (
          <li>
            배치 중{' '}
            <span className="tnum font-mono">
              {r.placementCount}/{r.placementNeeded}
            </span>
            : 배치 동안은 한 번에 크게 움직입니다.
          </li>
        )}
        <li>기대 점수는 내 MMR과 이 과제의 난이도(푼 사람들의 평균 점수)로 정합니다. MMR은 과제마다 처음 푼 결과만 반영합니다.</li>
      </ul>
      <Link to="/ranking" className="inline-flex w-fit items-center gap-1 text-[14px] font-semibold text-brand hover:underline">
        랭킹에서 내 위치 보기
      </Link>
    </div>
  )
}

export function MmrChangeCard({ attemptId }: { attemptId: string }) {
  const q = useQuery(attemptRatingQuery(attemptId))
  const r = q.data
  // 불러오지 못했거나 MMR 대상이 아니면 리포트를 방해하지 않게 아무것도 그리지 않는다
  if (q.error || !r || r.status === 'NOT_RATED') return null
  return (
    <Panel reveal label="MMR" title="MMR 변화" className="col-span-12">
      {r.status === 'APPLIED' ? (
        <Applied r={r as AttemptRating & { status: 'APPLIED' }} />
      ) : r.status === 'PENDING' ? (
        <p role="status" className="flex items-center gap-2 text-[15px] text-text-muted">
          <Loader2 size={16} className="animate-spin" aria-hidden /> MMR에 반영하는 중입니다.
        </p>
      ) : (
        <p className="text-[15px] leading-6 text-text-muted">
          {r.status === 'RETAKE'
            ? '같은 과제를 다시 푼 응시라 MMR에는 반영되지 않습니다.'
            : '복기로 이어서 푼 응시라 MMR에는 반영되지 않습니다.'}{' '}
          MMR은 과제마다 처음 푼 결과만 반영합니다. 이번 점수는 성장 기록과 복기에서 확인할 수 있습니다.
        </p>
      )}
    </Panel>
  )
}
