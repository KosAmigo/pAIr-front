import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { cx } from '../../components/cx'
import { CountUp, Reveal, StageSection } from '../../components/fx'
import { springs } from '../../lib/motion'

export type HeroStat = { label: string; value: number; unit?: string; tone?: 'caution' | 'alert' | 'signal' }

const TONE = { caution: 'text-stage-caution', alert: 'text-stage-alert', signal: 'text-stage-signal' }

export function ConsoleHero({
  badge,
  title,
  meta,
  stats,
  actions,
  centerStats,
  label,
}: {
  badge?: ReactNode
  title: ReactNode
  meta?: ReactNode
  stats?: HeroStat[]
  actions?: ReactNode
  centerStats?: boolean
  label: string
}) {
  return (
    <StageSection aria-label={label}>
      <div className="flex flex-wrap items-center gap-x-10 gap-y-6 px-8 py-7">
        <Reveal className="min-w-0 flex-1">
          {badge && <div className="mb-2 flex items-center gap-2">{badge}</div>}
          <h1 className="truncate text-[28px] leading-9 font-bold tracking-[-0.02em] text-stage-text">{title}</h1>
          {meta && (
            <div className="tnum mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[13px] text-stage-muted">{meta}</div>
          )}
        </Reveal>
        {stats && stats.length > 0 && (
          <dl className="flex gap-8">
            {stats.map((st) => (
              <div key={st.label} className={cx('flex flex-col', centerStats && 'items-center text-center')}>
                <dt className="label text-stage-muted">{st.label}</dt>
                <dd className="flex items-baseline gap-1">
                  <CountUp
                    value={st.value}
                    className={cx(
                      'font-mono text-[34px] leading-10 font-semibold',
                      st.tone && st.value > 0 ? TONE[st.tone] : 'text-stage-text',
                    )}
                  />
                  {st.unit && <span className="text-[13px] text-stage-muted">{st.unit}</span>}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    </StageSection>
  )
}

export function HeroSep() {
  return <span className="inline-block h-3 w-px shrink-0 self-center bg-stage-line-strong" aria-hidden />
}

/**
 * 선택된 버튼 뒤에서 버튼 사이를 미끄러지는 보라색 알약. 직군 탭과 정렬 묶음이 같이 쓴다.
 * 선택 값(value)이 바뀔 때만 위치를 다시 재서 움직인다. 페이지 넘김, 스크롤, 다시 그리기에서는 제자리.
 */
export function SelectedPill({ id, value }: { id: string; value: string }) {
  return (
    <motion.span
      layoutId={`${id}-pill`}
      layoutDependency={value}
      transition={springs.snappy}
      aria-hidden
      className="bg-brand-gradient absolute inset-0 z-0 rounded-full shadow-[0_8px_24px_-8px_rgb(108_71_255/0.6)]"
    />
  )
}

export function PillTabs<T extends string>({
  id,
  label,
  tabs,
  value,
  onChange,
  listTestId,
  panelId,
}: {
  id: string
  label: string
  tabs: { value: T; label: ReactNode; disabled?: boolean; hint?: string; tabId?: string; testId?: string }[]
  value: T
  onChange: (v: T) => void
  /** 탭 목록에 붙일 testid와, 탭이 조종하는 패널 id (있을 때만 aria-controls) */
  listTestId?: string
  panelId?: string
}) {
  return (
    <div role="tablist" aria-label={label} data-testid={listTestId} className="glass isolate flex w-fit gap-1 rounded-full p-1.5">
      {tabs.map((t) => {
        const on = t.value === value
        return (
          <button
            key={t.value}
            role="tab"
            type="button"
            id={t.tabId}
            data-testid={t.testId}
            aria-controls={panelId}
            aria-selected={on}
            aria-disabled={t.disabled || undefined}
            title={t.hint}
            onClick={() => !t.disabled && onChange(t.value)}
            className={cx(
              'relative inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-5 text-[15px] font-semibold whitespace-nowrap transition-colors',
              on ? 'text-on-accent' : t.disabled ? 'cursor-not-allowed text-text-faint' : 'text-text-muted hover:text-text',
            )}
          >
            {on && <SelectedPill id={id} value={value} />}
            <span className="relative z-10 inline-flex items-center gap-2 whitespace-nowrap">{t.label}</span>
          </button>
        )
      })}
    </div>
  )
}
