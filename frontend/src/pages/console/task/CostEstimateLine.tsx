import { useEffect, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import { CircleDollarSign } from 'lucide-react'
import { TweenNumber } from '../../../components/fx'
import { fmtUsd, type GenMode, type GenTrack, type MinutesPart } from '../../../data/taskGen'
import { costEstimateQuery } from '../../../data/taskGenCost'

const DEBOUNCE_MS = 300

/** parts: 시간대별 개수. 시간대마다 따로 예상 비용을 받아 더한다(골고루일 때 2~3개, 아니면 1개) */
export type CostLineQuery = { track: GenTrack; mode: GenMode; parts: MinutesPart[] }

function useDebounced<T>(v: T, ms: number): T {
  const [d, setD] = useState(v)
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms)
    return () => clearTimeout(t)
  }, [v, ms])
  return d
}

export function CostEstimateLine({ query }: { query: CostLineQuery | null }) {
  const key = query ? JSON.stringify(query) : ''
  const debounced = useDebounced(key, DEBOUNCE_MS)
  const q: CostLineQuery | null = debounced ? JSON.parse(debounced) : null
  const results = useQueries({
    queries: (q?.parts ?? []).map((p) => ({
      ...costEstimateQuery({ track: q!.track, minutes: p.minutes, mode: q!.mode, count: p.count }),
      enabled: !!q,
    })),
  })

  if (!query || !q || results.length === 0 || results.some((r) => !r.data || r.isError)) return null
  const ests = results.map((r) => r.data!)
  const totalUsd = ests.reduce((s, e) => s + e.totalUsd, 0)
  const totalCapUsd = ests.reduce((s, e) => s + e.totalCapUsd, 0)
  const rough = ests.some((e) => e.basis === 'DEFAULT')
  return (
    <p
      data-testid="cost-estimate"
      aria-live="polite"
      className="tnum flex items-center gap-1.5 text-[14px] font-semibold whitespace-nowrap text-text-muted"
    >
      <CircleDollarSign size={16} strokeWidth={2.25} aria-hidden className="shrink-0 text-brand" />
      <span>
        예상 <TweenNumber value={totalUsd} format={fmtUsd} className="font-bold text-text" />
      </span>{' '}
      <span className="ml-2 text-text-faint">
        최대 <TweenNumber value={totalCapUsd} format={fmtUsd} />
        {rough && ' (어림값)'}
      </span>
    </p>
  )
}
