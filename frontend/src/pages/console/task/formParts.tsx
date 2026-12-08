import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Coins, Zap } from 'lucide-react'
import { cx } from '../../../components/cx'
import { TRACK_ICON } from '../../../components/domainIcons'
import { GEN_MINUTES, mixParts, type BatchHours, type GenMinutes, type GenMode, type GenTrack, type GenUsage } from '../../../data/taskGen'
import { duration, easing, springs, useShouldAnimate } from '../../../lib/motion'
import { DEADLINE_OPTIONS, TRACKS, USAGES } from './formConsts'
import { deadlineHint } from './formHints'

const SEG =
  'relative isolate inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] px-3 text-[15px] font-bold outline-none select-none focus-visible:ring-4 focus-visible:ring-brand/30'
const SEG_OFF = 'text-text-muted hover:bg-brand/[0.045] hover:text-text'
const SEG_ON = 'text-brand'
const TRAIL = { type: 'spring', stiffness: 140, damping: 20 } as const

export function Group({ label, children, labelWidth = 'w-[52px] sm:w-auto' }: { label: string; children: ReactNode; labelWidth?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span className={cx('shrink-0 text-[13px] font-bold text-text-faint', labelWidth)}>{label}</span>
      {children}
    </div>
  )
}

type Option<T> = { value: T; content: ReactNode; title?: string }

function ChoiceGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
  width,
  disabled = false,
}: {
  label: string
  options: Option<T>[]
  value: T | null
  onChange: (v: T) => void
  width: string
  disabled?: boolean
}) {
  const id = useId()
  const run = useShouldAnimate({ essential: true })
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const onKey = (e: KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!d || disabled) return
    e.preventDefault()
    const n = (i + d + options.length) % options.length
    onChange(options[n].value)
    refs.current[n]?.focus()
  }
  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled}
      className={cx('flex min-w-0 flex-wrap gap-1', disabled && 'choice-off opacity-40')}
    >
      {options.map((o, i) => {
        const on = value === o.value
        return (
          <motion.button
            key={String(o.value)}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="radio"
            aria-checked={on}
            aria-disabled={disabled || undefined}
            tabIndex={disabled ? -1 : undefined}
            title={o.title}
            onClick={() => !disabled && onChange(o.value)}
            onKeyDown={(e) => onKey(e, i)}
            whileTap={run && !disabled ? { scale: 0.94 } : undefined}
            transition={springs.snappy}
            className={cx(
              SEG,
              width,
              'transition-[color,background-color] duration-200',
              on ? SEG_ON : SEG_OFF,
              disabled && 'cursor-default hover:bg-transparent hover:text-text-muted',
            )}
          >
            {on && (
              <>
                {run && (
                  <motion.span
                    layoutId={`${id}-trail`}
                    aria-hidden
                    transition={TRAIL}
                    className="choice-trail absolute inset-0 -z-20 rounded-[10px]"
                  />
                )}
                <motion.span
                  layoutId={`${id}-ring`}
                  aria-hidden
                  transition={run ? springs.snappy : { duration: 0 }}
                  className="choice-ring absolute inset-0 -z-10 rounded-[10px]"
                />
                <AnimatePresence>
                  {run && (
                    <motion.span
                      key={String(o.value)}
                      aria-hidden
                      initial={{ opacity: 0.55, scale: 0.7 }}
                      animate={{ opacity: 0, scale: 1.35 }}
                      transition={{ duration: duration.slow, ease: easing.expo }}
                      className="choice-flash pointer-events-none absolute inset-0 -z-10 rounded-[10px]"
                    />
                  )}
                </AnimatePresence>
              </>
            )}
            {o.content}
          </motion.button>
        )
      })}
    </div>
  )
}

export function TrackPicker({ value, onChange }: { value: GenTrack; onChange: (v: GenTrack) => void }) {
  const options = TRACKS.map((t) => {
    const Icon = TRACK_ICON[t.value]
    return {
      value: t.value,
      title: t.desc,
      content: (
        <>
          <Icon size={16} aria-hidden /> {t.title}
        </>
      ),
    }
  })
  return <ChoiceGroup label="직군" options={options} value={value} onChange={onChange} width="w-[104px]" />
}

export const MIX = 'MIX'
type MinutesChoice = GenMinutes | typeof MIX

/** mix 를 주면 '골고루'가 함께 나온다(자동 생성 전용). 골고루일 때 나뉘는 개수는 개수 칸 옆 칩(MixSplitChips)으로 보인다 */
export function MinutesPicker({
  value,
  onChange,
  mix,
}: {
  value: GenMinutes
  onChange: (v: GenMinutes) => void
  mix?: { on: boolean; count: number; onChange: (on: boolean) => void }
}) {
  const options: Option<MinutesChoice>[] = GEN_MINUTES.map((m) => ({
    value: m,
    content: (
      <span>
        <span className="tnum font-mono">{m}</span>분
      </span>
    ),
  }))
  if (mix) options.push({ value: MIX, content: <span>골고루</span> })
  const pick = (v: MinutesChoice) => {
    if (v === MIX) mix?.onChange(true)
    else {
      mix?.onChange(false)
      onChange(v)
    }
  }
  return (
    <ChoiceGroup
      label="제한 시간"
      options={options}
      value={mix?.on ? MIX : value}
      onChange={pick}
      width={mix ? 'w-[64px] last:w-[76px]' : 'w-[64px]'}
    />
  )
}

export function UsagePicker({ value, onChange }: { value: GenUsage; onChange: (v: GenUsage) => void }) {
  const options = USAGES.map((u) => ({
    value: u.value,
    content: (
      <>
        <u.icon size={16} aria-hidden /> {u.title}
      </>
    ),
  }))
  return <ChoiceGroup label="용도" options={options} value={value} onChange={onChange} width="w-[104px]" />
}

/** 골고루일 때 개수 옆에 시간대별 개수를 칩으로 보여 준다. 꺼져 있어도 자리는 그대로 두고(폭 예약) 부드럽게 나타난다 */
export function MixSplitChips({ on, count }: { on: boolean; count: number }) {
  return (
    <div
      data-testid="minutes-mix-split"
      data-on={on}
      aria-hidden={!on}
      className="flex min-w-0 items-center gap-1.5 @min-[664px]:min-w-[206px]"
    >
      {on &&
        mixParts(count).map((p) => (
          <span
            key={p.minutes}
            className="mix-chip tnum inline-flex h-7 items-center gap-1 rounded-full border border-line bg-panel-raised px-2.5 text-[13px] leading-none font-bold whitespace-nowrap text-text-muted"
          >
            {p.minutes}분 <span className="font-mono text-text">×{p.count}</span>
          </span>
        ))}
    </div>
  )
}

const MODES: (Option<GenMode> & { hint: string })[] = [
  {
    value: 'BATCH',
    hint: '배치로 보내 비용이 즉시의 절반이에요',
    content: (
      <>
        <Coins size={16} aria-hidden /> 절약
      </>
    ),
  },
  {
    value: 'NOW',
    hint: '바로 호출해 빨리 끝나요',
    content: (
      <>
        <Zap size={16} aria-hidden /> 즉시
      </>
    ),
  },
]

export function ModePicker({
  mode,
  hours,
  onMode,
  onHours,
  grid,
}: {
  mode: GenMode
  hours: BatchHours
  onMode: (m: GenMode) => void
  onHours: (h: BatchHours) => void
  grid?: [string, string]
}) {
  const batch = mode === 'BATCH'
  const deadlines = DEADLINE_OPTIONS.map(({ hours: h, name }) => ({
    value: h,
    title: name,
    content: (
      <span>
        <span className="tnum font-mono">{h}</span>시간
      </span>
    ),
  }))
  const hint = 'min-h-10 max-w-[340px] text-[13px] leading-5 break-keep text-text-muted'
  return (
    <div className={grid ? 'contents' : 'flex flex-wrap items-start gap-x-8 gap-y-3'}>
      <div className="flex min-w-0 flex-col gap-1.5">
        <Group label="방식" labelWidth={grid?.[0]}>
          <ChoiceGroup label="방식" options={MODES} value={mode} onChange={onMode} width="w-[88px]" />
        </Group>
        <p data-testid="mode-hint" className={hint}>
          {MODES.find((m) => m.value === mode)?.hint}
        </p>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <Group label="마감" labelWidth={grid?.[1]}>
          <ChoiceGroup label="마감" options={deadlines} value={hours} onChange={onHours} width="w-[72px]" disabled={!batch} />
        </Group>
        <p
          data-testid="deadline-hint"
          className={cx(hint, 'transition-opacity duration-200 motion-reduce:transition-none', !batch && 'opacity-40')}
        >
          {deadlineHint(hours)}
        </p>
      </div>
    </div>
  )
}
