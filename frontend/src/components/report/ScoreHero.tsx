import { useEffect, useState, type ReactNode } from 'react'
import { CountUp, Particles, Reveal, StageSection } from '../fx'
import { ScoreRadar, type RadarItem } from './ScoreRadar'

/** 처음 여는 리포트인지 (브라우저 저장소. 막혀 있으면 처음으로 보지 않는다) */
function firstView(key: string) {
  try {
    const k = `pair:report-seen:${key}`
    if (localStorage.getItem(k)) return false
    localStorage.setItem(k, '1')
    return true
  } catch {
    return false
  }
}

export function ScoreHero({
  kind,
  title,
  meta,
  total,
  max,
  items,
  aside,
  seenKey,
}: {
  kind?: string
  title: ReactNode
  meta: ReactNode
  total: number
  max: number
  items: RadarItem[]
  aside?: ReactNode
  seenKey: string
}) {
  const [fire, setFire] = useState(false)
  useEffect(() => {
    if (!firstView(seenKey)) return
    const t = window.setTimeout(() => setFire(true), 900)
    return () => window.clearTimeout(t)
  }, [seenKey])

  return (
    <StageSection className="col-span-12" aria-label="총점 요약">
      <Particles fire={fire} origin={{ x: 0.78, y: 0.32 }} />
      <div className="@container">
        <div className="grid items-center gap-6 px-7 py-7 @4xl:grid-cols-[minmax(0,1fr)_auto] @4xl:gap-10 @4xl:px-10 @4xl:py-9">
          <Reveal>
            {kind && <span className="label text-stage-brand">{kind}</span>}
            <h2
              className={`${kind ? 'mt-2 ' : ''}text-[30px] leading-10 font-bold tracking-[-0.02em] text-balance break-keep text-stage-text`}
            >
              {title}
            </h2>
            <div className="tnum mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[14px] text-stage-muted">{meta}</div>
          </Reveal>
          <div className="flex flex-wrap items-center justify-between gap-6 @4xl:flex-nowrap @4xl:gap-10">
            <ScoreRadar items={items} size={240} />
            <div className="flex flex-col items-end">
              <span className="label text-stage-muted">TOTAL SCORE</span>
              <div className="flex items-baseline gap-2">
                <CountUp
                  value={total}
                  className="font-mono text-[120px] leading-[120px] font-semibold tracking-[-0.04em] text-brand-gradient"
                />
                <span className="font-mono text-[20px] text-stage-muted">/{max}</span>
              </div>
              {aside && <div className="mt-1 text-[14px] text-stage-muted">{aside}</div>}
            </div>
          </div>
        </div>
      </div>
    </StageSection>
  )
}

export function StageSep() {
  return <span className="inline-block h-3 w-px shrink-0 self-center bg-stage-line-strong" aria-hidden />
}
