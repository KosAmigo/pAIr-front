// 시작 버튼 근처에 한 줄로 보이는 예상 비용. 직군·시간·방식·개수가 바뀌면 짧게 기다렸다가 다시 받는다(React Query, 조건별 캐시).
// 한 줄은 '예상 $0.45 최대 $1.20' 처럼 짧게. 새 값이 오면 금액이 이전 값에서 새 값까지 세어 간다(TweenNumber). 받는 동안은 이전 값을 그대로 보여 줘 줄이 깜빡이지 않는다.
// 불러오지 못하면 조용히 숨긴다(폼 사용을 막지 않는다).
import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CircleDollarSign } from 'lucide-react'
import { TweenNumber } from '../../../components/fx'
import { fmtUsd, type CostEstimateQuery } from '../../../data/taskGen'
import { costEstimateQuery } from '../../../data/taskGenCost'

const DEBOUNCE_MS = 300

function useDebounced<T>(v: T, ms: number): T {
  const [d, setD] = useState(v)
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms)
    return () => clearTimeout(t)
  }, [v, ms])
  return d
}

export function CostEstimateLine({ query }: { query: CostEstimateQuery | null }) {
  const key = query ? `${query.track}|${query.minutes}|${query.mode}|${query.count}` : ''
  const debounced = useDebounced(key, DEBOUNCE_MS)
  const [track, minutes, mode, count] = debounced.split('|')
  const q: CostEstimateQuery | null = debounced ? { track: track as CostEstimateQuery['track'], minutes: Number(minutes) as CostEstimateQuery['minutes'], mode: mode as CostEstimateQuery['mode'], count: Number(count) } : null
  const { data: est, isError } = useQuery({ ...costEstimateQuery(q ?? { track: 'DEV', minutes: 60, mode: 'NOW', count: 1 }), enabled: !!q })

  if (!query || !est || isError) return null
  // 짧게: "예상 $0.45  최대 $1.20". 구분은 가운데점 대신 간격으로, 최대는 한 톤 옅게
  return (
    <p data-testid="cost-estimate" aria-live="polite" className="tnum flex items-center gap-1.5 text-[14px] font-semibold whitespace-nowrap text-text-muted">
      <CircleDollarSign size={16} strokeWidth={2.25} aria-hidden className="shrink-0 text-brand" />
      <span>
        예상 <TweenNumber value={est.totalUsd} format={fmtUsd} className="font-bold text-text" />
      </span>{' '}
      <span className="ml-2 text-text-faint">
        최대 <TweenNumber value={est.totalCapUsd} format={fmtUsd} />
        {est.basis === 'DEFAULT' && ' (어림값)'}
      </span>
    </p>
  )
}
