import { motion, useReducedMotion } from 'motion/react'
import { cx } from '../cx'
import { dayLabel, type TrendPoint } from '../../data/dashboardSummary'
import { duration, easing } from '../../lib/motion'

const W = 760
const H = 240
const pad = { l: 40, r: 24, t: 24, b: 32 }

/** 최근 응시 종합 점수 추이(100점 만점 한 줄). 점선은 전체 평균 */
export function TrendChart({ points, average }: { points: TrendPoint[]; average: number | null }) {
  const reduce = useReducedMotion()
  const x = (i: number) => (points.length < 2 ? (pad.l + W - pad.r) / 2 : pad.l + (i * (W - pad.l - pad.r)) / (points.length - 1))
  const y = (v: number) => pad.t + ((100 - v) / 100) * (H - pad.t - pad.b)
  const line = points.map((p, i) => `${i ? 'L' : 'M'} ${x(i)} ${y(p.total)}`).join(' ')
  const area = `${line} L ${x(points.length - 1)} ${H - pad.b} L ${x(0)} ${H - pad.b} Z`
  const last = points.length - 1
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label={`종합 점수 추이: ${points.map((p) => `${dayLabel(p.startedAt)} ${p.total}점`).join(', ')}`}
    >
      <defs>
        <linearGradient id="trend-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: 'var(--color-brand)', stopOpacity: 0.28 }} />
          <stop offset="100%" style={{ stopColor: 'var(--color-brand)', stopOpacity: 0 }} />
        </linearGradient>
        <linearGradient id="trend-line" gradientUnits="userSpaceOnUse" x1={pad.l} x2={W - pad.r} y1="0" y2="0">
          <stop offset="0%" style={{ stopColor: 'var(--color-branch-3)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--color-brand-blue)' }} />
        </linearGradient>
      </defs>
      {[0, 25, 50, 75, 100].map((v) => (
        <g key={v}>
          <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--color-line)" strokeDasharray={v === 100 ? undefined : '3 5'} />
          <text x={pad.l - 10} y={y(v) + 4} textAnchor="end" className="fill-text-muted font-mono text-[12px]">
            {v}
          </text>
        </g>
      ))}
      {points.map((p, i) => (
        <text key={p.id} x={x(i)} y={H - 8} textAnchor="middle" className="fill-text-muted font-mono text-[12px]">
          {dayLabel(p.startedAt).slice(5)}
        </text>
      ))}
      {average != null && points.length > 1 && (
        <g>
          <line
            x1={pad.l}
            x2={W - pad.r}
            y1={y(average)}
            y2={y(average)}
            stroke="var(--color-text-muted)"
            strokeWidth={1.5}
            strokeDasharray="6 5"
          />
          <text x={W - pad.r} y={y(average) - 6} textAnchor="end" className="fill-text-muted font-mono text-[12px]">
            평균 {average}
          </text>
        </g>
      )}
      {points.length > 1 && (
        <>
          <motion.path
            d={area}
            fill="url(#trend-area)"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: duration.crawl, delay: 0.6 }}
          />
          <motion.path
            d={line}
            fill="none"
            stroke="url(#trend-line)"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ filter: 'drop-shadow(0 4px 10px color-mix(in srgb, var(--color-brand) 40%, transparent))' }}
            initial={reduce ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: duration.crawl * 1.4, ease: easing.expo, delay: 0.2 }}
          />
        </>
      )}
      {points.map((p, i) => {
        const isLast = i === last
        return (
          <g key={p.id}>
            <motion.circle
              cx={x(i)}
              cy={y(p.total)}
              r={isLast ? 7 : 4.5}
              fill="var(--color-panel)"
              stroke="var(--color-brand)"
              strokeWidth={isLast ? 3 : 2}
              style={{
                transformOrigin: `${x(i)}px ${y(p.total)}px`,
                filter: isLast ? 'drop-shadow(0 0 8px color-mix(in srgb, var(--color-brand) 70%, transparent))' : undefined,
              }}
              initial={reduce ? false : { scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ duration: duration.normal, delay: 0.3 + i * 0.08 }}
            >
              <title>{`${dayLabel(p.startedAt)} ${p.title} ${p.total}점`}</title>
            </motion.circle>
            <text
              x={x(i)}
              y={y(p.total) - 14}
              textAnchor="middle"
              className={cx('tnum font-mono font-semibold', isLast ? 'fill-brand text-[15px]' : 'fill-text-muted text-[12px]')}
            >
              {p.total}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
