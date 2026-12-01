// 과제 만들기 두 방식(자동 생성 / 직접 만들기)이 같이 쓰는 촘촘한 폼 부품.
// 직군·제한 시간·용도·방식·마감은 테두리 없는 글자 토글 묶음(ChoiceGroup, 콘솔 왼쪽 메뉴와 같은 방식).
// 고른 항목만 흐르는 그라데이션 외곽선이 감싸고, 다른 항목을 고르면 외곽선이 미끄러져 옮겨 간다(뒤따르는 잔광 + 고르는 순간 빛 번짐).
// 칸 폭은 고정이라 고르거나 상태가 바뀌어도 주변이 움직이지 않는다. 방식·마감은 접지 않고 항상 보인다.
import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Coins, Zap } from 'lucide-react'
import { cx } from '../../../components/cx'
import { TRACK_ICON } from '../../../components/domainIcons'
import { GEN_MINUTES, type BatchHours, type GenMinutes, type GenMode, type GenTrack, type GenUsage } from '../../../data/taskGen'
import { duration, easing, springs, useShouldAnimate } from '../../../lib/motion'
import { DEADLINE_OPTIONS, TRACKS, USAGES } from './formConsts'
import { deadlineHint } from './formHints'

const SEG = 'relative isolate inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] px-3 text-[15px] font-bold outline-none select-none focus-visible:ring-4 focus-visible:ring-brand/30'
const SEG_OFF = 'text-text-muted hover:bg-brand/[0.045] hover:text-text'
const SEG_ON = 'text-brand'
/** 외곽선이 옮겨 가는 스프링(본체)과 조금 늦게 따라오는 잔광 */
const TRAIL = { type: 'spring', stiffness: 140, damping: 20 } as const

/** 이름표 + 토글 묶음 한 칸. 줄이 모자라면 칸째로 아래로 내려간다 */
/** 이름표 + 선택지. labelWidth 를 주면 이름표 폭을 고정해 같은 칸의 선택지가 한 줄로 맞는다 */
export function Group({ label, children, labelWidth = 'w-[52px] sm:w-auto' }: { label: string; children: ReactNode; labelWidth?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span className={cx('shrink-0 text-[13px] font-bold text-text-faint', labelWidth)}>{label}</span>
      {children}
    </div>
  )
}

type Option<T> = { value: T; content: ReactNode; title?: string }

/**
 * 토글 묶음(radiogroup). 고른 항목의 외곽선은 layoutId 로 이어져 항목 사이를 미끄러진다.
 * disabled 면 같은 자리에서 흐리게 두고(고른 값은 보이게) 누르거나 Tab 으로 갈 수 없다. 방향키로 옆 항목을 고른다.
 */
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
            className={cx(SEG, width, 'transition-[color,background-color] duration-200', on ? SEG_ON : SEG_OFF, disabled && 'cursor-default hover:bg-transparent hover:text-text-muted')}
          >
            {on && (
              <>
                {/* 잔광: 본체보다 늦게 따라와 지나간 자리에 빛이 잠깐 남는다 */}
                {run && <motion.span layoutId={`${id}-trail`} aria-hidden transition={TRAIL} className="choice-trail absolute inset-0 -z-20 rounded-[10px]" />}
                <motion.span layoutId={`${id}-ring`} aria-hidden transition={run ? springs.snappy : { duration: 0 }} className="choice-ring absolute inset-0 -z-10 rounded-[10px]" />
                {/* 고르는 순간 짧은 빛 번짐 */}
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

export function MinutesPicker({ value, onChange }: { value: GenMinutes; onChange: (v: GenMinutes) => void }) {
  const options = GEN_MINUTES.map((m) => ({
    value: m,
    content: (
      <span>
        <span className="tnum font-mono">{m}</span>분
      </span>
    ),
  }))
  return <ChoiceGroup label="제한 시간" options={options} value={value} onChange={onChange} width="w-[64px]" />
}

/** 용도: 자가진단 / 실전. 설명은 아래 힌트 한 줄(usageHint)로 */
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

/** 개발 직군일 때만 보이는 안내 한 줄. 개발 과제는 항상 세 언어로 만들어지므로 켜고 끄는 칸은 없다 */
export function ThreeLanguagesNote() {
  return (
    <p data-testid="three-languages-note" className="text-[13px] leading-5 font-semibold break-keep text-text-muted">
      개발 과제는 Java·Python·C++ 세 언어로 만들어집니다
    </p>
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

/** 방식(절약 = 기본 / 즉시) + 마감. 설명은 각자 아래에. 마감은 즉시일 때도 같은 자리에서 흐리게 꺼 둔다(높이·폭이 그대로) */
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
  /** 바깥 격자의 칸으로 들어갈 때: 묶음 상자 없이(contents) 방식·마감이 각자 한 칸, 이름표 폭은 [첫 칸, 둘째 칸] */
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
  // 두 줄 높이를 늘 잡아 둬서, 방식·마감을 바꿔 설명 길이가 달라져도 아래가 밀리지 않는다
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
        <p data-testid="deadline-hint" className={cx(hint, 'transition-opacity duration-200 motion-reduce:transition-none', !batch && 'opacity-40')}>
          {deadlineHint(hours)}
        </p>
      </div>
    </div>
  )
}
