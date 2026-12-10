// 자가진단 리포트의 코칭 블록: 다음에 기를 역량, 티어 변화, 역량별 피드백, 지난 응시와 비교.
// 응시자 본인을 위한 따뜻한 말투. 점수는 작은 보조 표시로만 두고 감점 숫자를 키우지 않는다.
import { useId, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, ChevronDown, Clock, Sprout, TrendingDown, TrendingUp } from 'lucide-react'
import type { CoachingTask } from '../../api'
import { TIERS } from '../../data/ranking'
import { STATS } from '../../data/stats'
import { deltaText, type FeedbackRow, type GrowCard, type HistoryChange, type RatingChange } from '../../data/reportModels'
import { isLiveOrigin } from '../../data/taskOrigin'
import { duration, easing, springs, useShouldAnimate } from '../../lib/motion'
import { cx } from '../cx'
import { OriginBadge } from '../OriginBadge'
import { TierIcon } from '../TierIcon'
import { CountUp, Particles, RevealGroup, RevealItem } from '../fx'
import { TRACK_ICON } from '../domainIcons'
import { Panel } from '../ui'

const colorOf = (key: string) => STATS.find((s) => s.key === key)?.color ?? 'var(--color-brand)'

function TaskCard({ t }: { t: CoachingTask }) {
  const Icon = t.track === 'BIZ' ? TRACK_ICON.BIZ : TRACK_ICON.DEV
  return (
    <li className="flex items-center gap-3 rounded-lg border border-line bg-panel px-3.5 py-3">
      <span
        className={cx(
          'inline-flex size-9 shrink-0 items-center justify-center rounded-md',
          t.track === 'BIZ' ? 'bg-comp-6/10 text-comp-6' : 'bg-branch-2/10 text-branch-2',
        )}
      >
        <Icon size={18} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 text-[15px] leading-6 font-semibold break-words text-text">{t.title}</span>
          {isLiveOrigin(t) && <OriginBadge />}
        </p>
        <p className="mt-0.5 inline-flex items-center gap-1 text-[13px] text-text-muted">
          <Clock size={13} aria-hidden /> {t.minutes}분
        </p>
      </div>
      <Link
        to={`/exam/new?task=${encodeURIComponent(t.code)}`}
        aria-label={`${t.title} 바로 도전`}
        className="bg-brand-gradient inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold whitespace-nowrap text-on-accent transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.97]"
      >
        바로 도전
      </Link>
    </li>
  )
}

function Practice({ items, color }: { items: string[]; color: string }) {
  const [done, setDone] = useState<Set<number>>(() => new Set())
  const uid = useId()
  if (items.length === 0) return null
  return (
    <fieldset className="mt-4">
      <legend className="text-[13px] font-semibold text-text-muted">
        이렇게 연습해 봐요 ({done.size}/{items.length})
      </legend>
      <ul className="mt-2 flex flex-col gap-1.5">
        {items.map((p, i) => (
          <li key={p}>
            <label
              htmlFor={`${uid}-${i}`}
              className="flex min-h-10 cursor-pointer items-start gap-2.5 rounded-md px-2 py-1.5 hover:bg-panel-raised"
            >
              <input
                id={`${uid}-${i}`}
                type="checkbox"
                checked={done.has(i)}
                onChange={() =>
                  setDone((s) => {
                    const n = new Set(s)
                    if (n.has(i)) n.delete(i)
                    else n.add(i)
                    return n
                  })
                }
                className="mt-1 size-[18px] shrink-0"
                style={{ accentColor: color }}
              />
              <span
                className={cx(
                  'text-[15px] leading-6 transition-colors duration-150',
                  done.has(i) ? 'text-text-faint line-through' : 'text-text',
                )}
              >
                {p}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  )
}

/** 맨 위 "다음에 기를 역량" 카드 1~2개 */
export function GrowCards({ cards }: { cards: GrowCard[] }) {
  if (cards.length === 0) return null
  return (
    <section aria-label="다음에 기를 역량" className="col-span-12">
      <div className="mb-3 flex items-baseline gap-3">
        <span className="label flex items-center gap-1.5 text-signal">
          <Sprout size={14} aria-hidden /> GROW NEXT
        </span>
        <h2 className="text-h2 font-semibold text-text">다음에 기를 역량</h2>
      </div>
      <RevealGroup className={cx('grid gap-3', cards.length > 1 && '@5xl:grid-cols-2')}>
        {cards.map((c) => {
          const color = colorOf(c.key)
          return (
            <RevealItem key={c.key} className="flex">
              <article
                className="flex w-full flex-col rounded-xl border border-line bg-panel p-5 shadow-sm"
                style={{ backgroundImage: `linear-gradient(135deg, color-mix(in srgb, ${color} 9%, transparent), transparent 55%)` }}
              >
                <h3 className="flex items-center gap-2 text-[20px] leading-7 font-bold text-text">
                  <span className="size-2.5 rounded-full" style={{ background: color }} aria-hidden />
                  {c.name}
                </h3>
                <p className="mt-2 text-[16px] leading-7 text-pretty text-text">{c.reason}</p>
                <Practice items={c.practice} color={color} />
                {c.tasks.length > 0 && (
                  <div className="mt-5">
                    <p className="text-[13px] font-semibold text-text-muted">이 과제로 이어 가 봐요</p>
                    <ul className="mt-2 flex flex-col gap-2">
                      {c.tasks.map((t) => (
                        <TaskCard key={t.code} t={t} />
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            </RevealItem>
          )
        })}
      </RevealGroup>
    </section>
  )
}

/** 티어 변화. 티어가 오르면 배지가 튀어 오르고 색종이가 터진다. 모션 줄이기에서는 정지 */
export function TierChangeCard({ change }: { change: RatingChange }) {
  const run = useShouldAnimate()
  const tier = change.tier ? TIERS[change.tier] : null
  const before = change.tierBefore ? TIERS[change.tierBefore] : null
  const celebrate = change.tierUp && !!tier
  return (
    <Panel reveal label="TIER" title="이번 응시로 달라진 점" className="relative col-span-12 overflow-hidden">
      <Particles fire={celebrate} origin={{ x: 0.5, y: 0.3 }} />
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
        <div className="flex items-center gap-3">
          <span className="tnum font-mono text-[20px] text-text-muted">{change.before.toLocaleString('ko-KR')}</span>
          <ArrowRight size={18} className="text-text-faint" aria-hidden />
          <CountUp
            value={change.after}
            from={change.before}
            grouping
            className="tnum font-mono text-[34px] leading-10 font-extrabold text-text"
          />
          <span
            className={cx(
              'inline-flex min-w-[72px] items-center justify-center gap-1 rounded-full px-2.5 py-1 text-[15px] font-bold',
              change.up ? 'bg-signal/10 text-signal' : 'bg-panel-raised text-text-muted',
            )}
          >
            {change.up ? <TrendingUp size={15} aria-hidden /> : <TrendingDown size={15} aria-hidden />}
            {change.delta > 0 ? '+' : ''}
            {change.delta}
          </span>
        </div>
        {tier && (
          <div className="flex items-center gap-3">
            {change.tierChanged && before && change.tierBefore && (
              <>
                <span className="flex flex-col items-center gap-1 opacity-60">
                  <TierIcon tier={change.tierBefore} size={48} decorative />
                  <span className="text-[13px] text-text-muted line-through decoration-1">{before.label}</span>
                </span>
                <ArrowRight size={18} className="text-text-faint" aria-hidden />
              </>
            )}
            <motion.span
              className="flex flex-col items-center gap-1"
              initial={celebrate && run ? { scale: 0.6, opacity: 0 } : false}
              animate={{ scale: 1, opacity: 1 }}
              transition={celebrate && run ? { ...springs.gentle, delay: 0.5 } : { duration: duration.instant }}
            >
              <TierIcon tier={change.tier} size={96} animated decorative />
              <span className="text-[18px] leading-6 font-extrabold text-text">{tier.label}</span>
            </motion.span>
          </div>
        )}
      </div>
      <p role="status" className="mt-3 text-[15px] leading-6 text-text">
        {celebrate
          ? `${tier!.label} 티어로 올랐어요. 꾸준히 쌓은 연습이 결과로 나타났어요.`
          : change.up
            ? '점수가 올랐어요. 이 흐름을 이어 가 봐요.'
            : '이번에는 조금 내려갔지만 괜찮아요. 아래 코칭대로 한 번만 다시 해 보면 금세 돌아와요.'}
      </p>
    </Panel>
  )
}

function Spark({ points, color }: { points: number[]; color: string }) {
  const w = 96
  const h = 28
  const lo = Math.min(...points)
  const hi = Math.max(...points)
  const span = hi - lo || 1
  const xy = points.map(
    (p, i) => [points.length === 1 ? w / 2 : (i / (points.length - 1)) * (w - 8) + 4, h - 4 - ((p - lo) / span) * (h - 8)] as const,
  )
  const last = xy[xy.length - 1]
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className="shrink-0" aria-hidden>
      <polyline
        points={xy.map(([x, y]) => `${x},${y}`).join(' ')}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.55"
      />
      <circle cx={last[0]} cy={last[1]} r="3.5" fill={color} />
    </svg>
  )
}

/** 지난 응시와 비교: 역량별 작은 선과 변화량 */
export function HistoryCompare({ rows, count }: { rows: HistoryChange[]; count: number }) {
  if (rows.length === 0) return null
  return (
    <Panel reveal label="PROGRESS" title={`지난 응시 ${count}번과 비교`} className="col-span-12">
      <ul className="grid gap-x-8 gap-y-1 @3xl:grid-cols-2">
        {rows.map((r) => {
          const d = r.delta ?? 0
          return (
            <li key={r.key} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
              <span className="min-w-0 flex-1 text-[15px] font-semibold text-text">{r.name}</span>
              <Spark points={r.points} color={colorOf(r.key)} />
              <span
                className={cx(
                  'tnum w-[56px] shrink-0 text-right font-mono text-[14px] font-semibold',
                  d > 0 ? 'text-signal' : 'text-text-muted',
                )}
              >
                {deltaText(r.delta)}
              </span>
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-[13px] text-text-muted">
        이번 점수가 직전 응시보다 어땠는지 보여 줘요. 선은 오래된 응시부터 이번까지 흐름이에요.
      </p>
    </Panel>
  )
}

const LINES: { key: 'did' | 'why' | 'next'; label: string; tone: string }[] = [
  { key: 'did', label: '이렇게 했어요', tone: 'text-info' },
  { key: 'why', label: '이게 중요한 이유', tone: 'text-caution' },
  { key: 'next', label: '다음엔 이렇게', tone: 'text-signal' },
]

export type FeedbackCardData = {
  key: string
  name: string
  score: number
  max: number
  color: string
  /** 세 줄이 없는 역량은 null: 점수와 자세히 보기만 그린다 */
  feedback: FeedbackRow | null
  fallbackNote: string
  detail?: ReactNode
}

/** 역량 6개 피드백 카드. 점수는 작게, 감점 근거와 대화 기록은 접힌 "자세히 보기" */
export function FeedbackCards({ cards }: { cards: FeedbackCardData[] }) {
  const [open, setOpen] = useState<string | null>(null)
  const uid = useId()
  return (
    <section className="col-span-12" aria-label="역량별 피드백">
      <div className="mb-3 flex items-baseline gap-3">
        <span className="label">FEEDBACK</span>
        <h2 className="text-h2 font-semibold text-text">역량별 피드백</h2>
      </div>
      <RevealGroup className="grid grid-cols-1 gap-3 @3xl:grid-cols-2">
        {cards.map((c) => {
          const on = open === c.key
          const panelId = `${uid}-${c.key}`
          return (
            // 펼친 카드는 두 칸을 차지해 체크표가 좁은 칸에서 줄바꿈되지 않게 한다
            <RevealItem key={c.key} className={cx('flex', on && '@3xl:col-span-2')}>
              <article className="flex w-full flex-col rounded-xl border border-line bg-panel p-5 shadow-sm">
                <header className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full" style={{ background: c.color }} aria-hidden />
                  <h3 className="min-w-0 flex-1 text-[18px] font-bold text-text">{c.name}</h3>
                  <span
                    className="tnum rounded-full bg-panel-raised px-2.5 py-0.5 font-mono text-[12px] text-text-muted"
                    aria-label={`점수 ${c.max}점 만점에 ${c.score}점`}
                  >
                    {c.score}/{c.max}
                  </span>
                </header>
                {c.feedback ? (
                  <dl className="mt-3 flex flex-col gap-2.5">
                    {LINES.map((l) => (
                      <div key={l.key}>
                        <dt className={cx('text-[13px] font-bold', l.tone)}>{l.label}</dt>
                        <dd className="mt-0.5 text-[15px] leading-6 text-pretty text-text">{c.feedback![l.key]}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="mt-3 text-[15px] leading-6 text-text-muted">{c.fallbackNote}</p>
                )}
                {c.detail && (
                  <>
                    <button
                      type="button"
                      aria-expanded={on}
                      aria-controls={panelId}
                      onClick={() => setOpen(on ? null : c.key)}
                      className="mt-4 inline-flex h-10 w-fit items-center gap-1 rounded-full px-3 text-[14px] font-semibold text-brand transition-colors hover:bg-brand-dim"
                    >
                      자세히 보기
                      <ChevronDown size={16} aria-hidden className={cx('transition-transform duration-150', on && 'rotate-180')} />
                    </button>
                    <motion.div
                      id={panelId}
                      hidden={!on}
                      initial={false}
                      animate={on ? { opacity: 1 } : { opacity: 0 }}
                      transition={{ duration: duration.normal, ease: easing.expo }}
                      className="-mx-5 mt-2 -mb-5 overflow-x-auto rounded-b-xl"
                    >
                      {on && c.detail}
                    </motion.div>
                  </>
                )}
              </article>
            </RevealItem>
          )
        })}
      </RevealGroup>
    </section>
  )
}
