// 콘솔 화면 맨 위의 요약 카드: 영문 라벨, 제목, 설명, 버튼, 오른쪽 숫자 칸. 과제·회차·회사·회원·통계 등 모든 콘솔 화면이 같은 모양을 쓴다.
import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cx } from '../../components/cx'
import { CountUp, StageSection } from '../../components/fx'

export type SummaryTone = { num: string; icon: string }

export const SUMMARY_TONE = {
  brand: { num: 'text-stage-brand', icon: 'bg-stage-brand/12 text-stage-brand' },
  caution: { num: 'text-stage-caution', icon: 'bg-stage-caution/12 text-stage-caution' },
  alert: { num: 'text-stage-alert', icon: 'bg-stage-alert/12 text-stage-alert' },
  signal: { num: 'text-stage-signal', icon: 'bg-stage-signal/12 text-stage-signal' },
  plain: { num: 'text-stage-text', icon: 'bg-stage-text/8 text-stage-text' },
} satisfies Record<string, SummaryTone>

export type SummaryTile = {
  key: string
  label: string
  icon: LucideIcon
  tone: SummaryTone
  /** 숫자는 올라가는 숫자로(0이면 흐리게), 글은 그대로 보인다 */
  value: number | string
  unit?: string
  sub?: string
  title?: string
  /** 숫자 칸 아이콘을 깜빡여 눈에 띄게 한다 */
  pulse?: boolean
  /** 누르면 목록이 바뀌는 칸이면 onClick, 지금 고른 칸이면 pressed */
  onClick?: () => void
  pressed?: boolean
}

const COLUMNS: Record<number, string> = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-2 sm:grid-cols-4' }
const TILE_BASE = 'glass-stage flex min-w-[150px] flex-col gap-2 rounded-2xl border px-5 py-4 text-left'

export function ConsoleSummary({
  label,
  eyebrow,
  title,
  titleAside,
  description,
  actions,
  tilesLabel,
  tiles,
  loading = false,
}: {
  /** 영역 이름(스크린 리더) */
  label: string
  /** 제목 위 영문 라벨 */
  eyebrow: string
  title: ReactNode
  /** 제목 오른쪽에 붙일 작은 표시(상태 배지 등) */
  titleAside?: ReactNode
  description?: ReactNode
  actions?: ReactNode
  tilesLabel: string
  tiles: SummaryTile[]
  /** 불러오는 중이면 숫자 대신 - 를 보인다 */
  loading?: boolean
}) {
  return (
    <StageSection aria-label={label} className="px-8 py-7">
      <div className="flex flex-wrap items-center gap-x-10 gap-y-6">
        <div className="min-w-[260px] flex-1">
          <p className="label text-stage-brand">{eyebrow}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="text-[30px] leading-10 font-extrabold tracking-[-0.03em] break-keep text-stage-text">{title}</h1>
            {titleAside}
          </div>
          {description && (
            <div className="mt-2 text-[15px] font-medium break-keep text-stage-muted" aria-live="polite">
              {description}
            </div>
          )}
          {actions && <div className="mt-5 flex flex-wrap items-center gap-3">{actions}</div>}
        </div>
        <div role="group" aria-label={tilesLabel} className={cx('grid w-full gap-3 lg:w-auto', COLUMNS[tiles.length] ?? COLUMNS[3])}>
          {tiles.map((t) => (
            <Tile key={t.key} tile={t} loading={loading} />
          ))}
        </div>
      </div>
    </StageSection>
  )
}

function Tile({ tile: t, loading }: { tile: SummaryTile; loading: boolean }) {
  const Icon = t.icon
  const body = (
    <>
      <span className="flex items-center gap-2">
        <span className={cx('inline-flex size-8 items-center justify-center rounded-lg', t.tone.icon)}>
          <Icon size={17} aria-hidden className={t.pulse ? 'rec-pulse' : undefined} />
        </span>
        <span className="text-[14px] font-bold text-stage-text">{t.label}</span>
      </span>
      <span className="flex items-baseline gap-1">
        {loading ? (
          <span className="font-mono text-[40px] leading-[48px] font-semibold text-stage-faint">-</span>
        ) : typeof t.value === 'number' ? (
          <CountUp
            value={t.value}
            className={cx('font-mono text-[40px] leading-[48px] font-semibold', t.value > 0 ? t.tone.num : 'text-stage-faint')}
          />
        ) : (
          <span className="tnum font-mono text-[28px] leading-[48px] font-semibold text-stage-text">{t.value}</span>
        )}
        {t.unit && <span className="text-[13px] font-medium text-stage-muted">{t.unit}</span>}
      </span>
      {t.sub && <span className="text-[12px] leading-4 break-keep text-stage-muted">{t.sub}</span>}
    </>
  )
  if (!t.onClick) {
    return (
      <div title={t.title} className={cx(TILE_BASE, 'border-stage-line')}>
        {body}
      </div>
    )
  }
  return (
    <button
      type="button"
      onClick={t.onClick}
      aria-pressed={t.pressed}
      title={t.title}
      className={cx(
        TILE_BASE,
        'transition-[transform,box-shadow,border-color] duration-150 hover:-translate-y-0.5 hover:shadow-md',
        t.pressed ? 'border-stage-line-strong shadow-md ring-2 ring-stage-brand/40' : 'border-stage-line',
      )}
    >
      {body}
    </button>
  )
}
