import { cx } from '../../components/cx'
import { suspectsOf, unreviewedOf } from '../../data/consoleSessions'
import type { ProctorEventView, ResultRow, SessionResult } from '../../consoleApi'

export type StatCol = { name: string; max: number; color: string; focus?: boolean }

const pct = (r: ResultRow) => (r.score != null && r.maxScore ? (r.score / r.maxScore) * 100 : null)
const mean = (xs: number[]) => xs.reduce((n, x) => n + x, 0) / xs.length
const sd = (xs: number[]) => {
  const m = mean(xs)
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)))
}
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  const h = s.length >> 1
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2
}

/** 회차 전체 통계: 평가자가 한눈에 판단할 순서(요약 숫자, 점수 분포, 상위/하위, 역량, 위험 신호) */
export function SessionStatsOverview({
  r,
  cols,
  maxOf,
  events,
}: {
  r: SessionResult
  cols: StatCol[]
  maxOf: (c: StatCol) => number
  events: ProctorEventView[]
}) {
  const scored = r.rows.filter((x) => x.score != null && x.maxScore)
  if (scored.length === 0) return null
  const pcts = scored.map((x) => pct(x)!)
  const avgPct = mean(pcts)
  const best = scored.reduce((a, b) => (pct(b)! > pct(a)! ? b : a), scored[0])
  const ranked = [...scored].sort((a, b) => pct(b)! - pct(a)!)
  const n = Math.min(3, Math.floor(ranked.length / 2))
  const top = ranked.slice(0, Math.max(n, 1))
  const bottom = n > 0 ? ranked.slice(-n).reverse() : []
  const suspectTotal = r.rows.reduce((t, x) => t + suspectsOf(events, x.participantId), 0)
  const openTotal = r.rows.reduce((t, x) => t + unreviewedOf(events, x.participantId), 0)
  const risky = r.rows
    .map((x) => ({ x, sus: suspectsOf(events, x.participantId), open: unreviewedOf(events, x.participantId) }))
    .filter((v) => v.sus > 0 || v.open > 0)
    .sort((a, b) => b.sus - a.sus || b.open - a.open)
    .slice(0, 5)
  const stuck = r.submitted - r.scored

  return (
    <div className="flex flex-col gap-4">
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-5" aria-label="회차 요약">
        <Tile
          label="평균 총점"
          value={r.average != null ? String(Math.round(r.average)) : '—'}
          note={`중앙값 ${Math.round(median(scored.map((x) => x.score!)))}`}
        />
        <Tile label="최고 점수" value={String(best.score)} note={best.name} />
        <Tile label="점수 편차" value={sd(pcts).toFixed(1)} note={`평균 득점률 ${avgPct.toFixed(0)}%`} />
        <Tile label="채점 완료" value={`${r.scored}/${r.participants}`} note={stuck > 0 ? `채점 중 ${stuck}명` : `제출 ${r.submitted}명`} />
        <Tile
          label="부정 의심 확정"
          value={String(suspectTotal)}
          tone={suspectTotal > 0 ? 'alert' : undefined}
          note={openTotal > 0 ? `미확인 ${openTotal}건` : '미확인 없음'}
        />
      </ul>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <ScoreHistogram buckets={r.distribution} avgPct={avgPct} count={scored.length} />
        <section className="flex flex-col gap-4 rounded-xl border border-line bg-panel p-4 shadow-sm" aria-label="상위와 하위">
          <RankList title="상위" rows={top} tone="signal" />
          {bottom.length > 0 && <RankList title="하위" rows={bottom} tone="caution" />}
        </section>
      </div>

      <Competencies r={r} cols={cols} maxOf={maxOf} />

      {risky.length > 0 && (
        <section className="rounded-xl border border-line bg-panel p-4 shadow-sm" aria-label="위험 신호">
          <h3 className="mb-2 text-[15px] font-bold text-text">위험 신호</h3>
          <ul className="flex flex-col divide-y divide-line">
            {risky.map(({ x, sus, open }) => (
              <li key={x.participantId} className="flex h-11 items-center gap-3 text-[14px]">
                <span className="w-32 truncate font-semibold text-text">{x.name}</span>
                <span className="tnum font-mono text-[13px] text-text-muted">{x.score != null ? `${x.score}점` : '채점 전'}</span>
                <span className="ml-auto flex items-center gap-3 text-[13px] font-semibold">
                  {sus > 0 && <span className="text-alert">부정 의심 {sus}건</span>}
                  {open > 0 && <span className="text-caution">미확인 {open}건</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function Tile({ label, value, note, tone }: { label: string; value: string; note: string; tone?: 'alert' }) {
  return (
    <li className="rounded-xl border border-line bg-panel px-4 py-3 shadow-sm">
      <p className="text-[13px] font-semibold text-text-muted">{label}</p>
      <p className={cx('tnum font-mono text-[28px] leading-9 font-bold', tone === 'alert' ? 'text-alert' : 'text-text')}>{value}</p>
      <p className="truncate text-[12px] font-medium text-text-muted">{note}</p>
    </li>
  )
}

/** 점수 분포: 한 계열이라 범례 없이 제목이 이름을 대신한다. 막대 바닥은 기준선에 붙이고 위쪽만 둥글게 */
function ScoreHistogram({ buckets, avgPct, count }: { buckets: SessionResult['distribution']; avgPct: number; count: number }) {
  const peak = Math.max(1, ...buckets.map((b) => b.count))
  return (
    <section className="rounded-xl border border-line bg-panel p-4 shadow-sm" aria-label="총점 분포">
      <header className="mb-3 flex items-baseline gap-2">
        <h3 className="text-[15px] font-bold text-text">총점 분포</h3>
        <span className="text-[13px] text-text-muted">만점 대비 10% 구간, {count}명</span>
      </header>
      <div className="relative">
        <div
          className="relative flex h-40 items-end gap-0.5 border-b border-line-strong"
          role="img"
          aria-label={`총점 분포 ${buckets.map((b) => `${b.from}~${b.to}% ${b.count}명`).join(', ')}`}
        >
          {buckets.map((b) => (
            <div
              key={b.from}
              className="group relative flex h-full flex-1 flex-col items-center justify-end"
              title={`${b.from}~${b.to}% : ${b.count}명`}
            >
              {b.count > 0 && <span className="tnum mb-1 font-mono text-[12px] font-semibold text-text">{b.count}</span>}
              <span
                className="w-full rounded-t-[4px] bg-brand transition-opacity group-hover:opacity-80"
                style={{ height: `${(b.count / peak) * 80}%`, minHeight: b.count > 0 ? 4 : 0 }}
              />
            </div>
          ))}
          <span
            className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-text/50"
            style={{ left: `${Math.min(100, avgPct)}%` }}
            aria-hidden
          />
        </div>
        <div className="mt-1 flex text-[12px] font-medium text-text-muted">
          {buckets.map((b) => (
            <span key={b.from} className="tnum flex-1 text-center font-mono">
              {b.from}
            </span>
          ))}
        </div>
        <p className="mt-2 text-[12px] font-medium text-text-muted">세로선은 평균 득점률 {avgPct.toFixed(0)}%</p>
      </div>
    </section>
  )
}

function RankList({ title, rows, tone }: { title: string; rows: ResultRow[]; tone: 'signal' | 'caution' }) {
  return (
    <div>
      <h3 className={cx('mb-1 text-[14px] font-bold', tone === 'signal' ? 'text-signal' : 'text-caution')}>{title}</h3>
      <ul className="flex flex-col">
        {rows.map((x) => (
          <li key={x.participantId} className="flex h-9 items-center gap-3 text-[14px]">
            <span className="tnum w-8 font-mono text-[13px] font-semibold text-text-muted">{x.rank}위</span>
            <span className="min-w-0 flex-1 truncate font-semibold text-text">{x.name}</span>
            <span className="tnum font-mono text-[13px] font-semibold text-text">
              {x.score}
              <span className="text-text-muted"> / {x.maxScore}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** 역량별: 평균과 편차, 상위 25%와 하위 25% 평균, 응시자 점 분포. 약한 역량부터 위에 보여 판단이 빠르다 */
function Competencies({ r, cols, maxOf }: { r: SessionResult; cols: StatCol[]; maxOf: (c: StatCol) => number }) {
  const rows = r.rows.filter((x) => x.items)
  if (rows.length === 0 || cols.length === 0) return null
  const stats = cols.map((c) => {
    const max = maxOf(c)
    const vals = rows.map((p) => ({ p, v: p.items?.[c.name] ?? 0 }))
    const xs = vals.map((x) => x.v)
    return { c, max, vals, avg: mean(xs), sd: sd(xs), top: r.topItemAverages[c.name], bottom: r.bottomItemAverages[c.name] }
  })
  const ratio = (s: (typeof stats)[number]) => s.avg / s.max
  const weakest = stats.reduce((a, b) => (ratio(b) < ratio(a) ? b : a), stats[0])
  const strongest = stats.reduce((a, b) => (ratio(b) > ratio(a) ? b : a), stats[0])
  return (
    <section className="overflow-hidden rounded-xl border border-line bg-panel shadow-sm" aria-label="역량별 분포">
      <header className="flex flex-wrap items-baseline gap-x-3 border-b border-line px-4 py-3">
        <h3 className="text-[15px] font-bold text-text">역량별 분포</h3>
        {stats.length > 1 && (
          <span className="text-[13px] font-medium text-text-muted">
            가장 높은 역량 <b className="text-signal">{strongest.c.name}</b>, 가장 낮은 역량{' '}
            <b className="text-caution">{weakest.c.name}</b>
          </span>
        )}
        <span className="tnum ml-auto font-mono text-[13px] text-text-muted">{rows.length}명</span>
      </header>
      <ul className="flex flex-col gap-3 px-5 py-4">
        {stats.map(({ c, max, vals, avg, sd: dev, top, bottom }) => (
          <li key={c.name} className="grid grid-cols-[130px_minmax(0,1fr)_170px] items-center gap-4">
            <span className="flex items-center gap-2 text-[14px] font-semibold text-text">
              <span className="size-2 shrink-0 rounded-full" style={{ background: c.color }} aria-hidden />
              {c.name}
              {c.focus && <span className="rounded-md bg-brand-dim px-1.5 py-0.5 text-[11px] font-bold text-brand">중점</span>}
            </span>
            <div className="relative h-6" role="img" aria-label={`${c.name} 분포: 평균 ${avg.toFixed(1)} / ${max}, 편차 ${dev.toFixed(1)}`}>
              <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-panel-raised" aria-hidden />
              <span
                className="absolute top-1/2 h-3 -translate-y-1/2 rounded-full opacity-20"
                style={{
                  left: `${Math.max(0, ((avg - dev) / max) * 100)}%`,
                  width: `${Math.min(100, ((avg + dev) / max) * 100) - Math.max(0, ((avg - dev) / max) * 100)}%`,
                  background: c.color,
                }}
                aria-hidden
              />
              <span
                className="absolute top-0 bottom-0 w-0.5 -translate-x-1/2 rounded-full bg-text/60"
                style={{ left: `${Math.min(100, (avg / max) * 100)}%` }}
                aria-hidden
              />
              {vals.map(({ p, v }) => (
                <span
                  key={p.participantId}
                  title={`${p.name} ${v} / ${max}`}
                  className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-panel"
                  style={{ left: `${Math.min(100, (v / max) * 100)}%`, background: c.color }}
                />
              ))}
            </div>
            <span className="tnum text-right font-mono text-[12px] text-text-muted">
              평균 <b className="text-[13px] text-text">{avg.toFixed(1)}</b>/{max}, 편차 {dev.toFixed(1)}
              {top != null && bottom != null && (
                <>
                  <br />
                  상위 {top.toFixed(1)}, 하위 {bottom.toFixed(1)}
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
