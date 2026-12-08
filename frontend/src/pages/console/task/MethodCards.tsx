import { useRef, type KeyboardEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, PenLine, Sparkles, type LucideIcon } from 'lucide-react'
import { cx } from '../../../components/cx'
import { distance, springs, useShouldAnimate } from '../../../lib/motion'

export type Method = 'auto' | 'manual'

const METHODS: { value: Method; title: string; desc: string; icon: LucideIcon }[] = [
  { value: 'auto', title: '자동 생성', desc: 'AI가 주제까지 골라 여러 개를 한 번에', icon: Sparkles },
  { value: 'manual', title: '직접 만들기', desc: '주제와 함정을 정해 1개', icon: PenLine },
]

export function MethodCards({ value, onChange }: { value: Method; onChange: (v: Method) => void }) {
  const run = useShouldAnimate()
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const go = (i: number) => {
    const n = (i + METHODS.length) % METHODS.length
    onChange(METHODS[n].value)
    refs.current[n]?.focus()
  }
  const onKey = (e: KeyboardEvent, i: number) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') go(i + 1)
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') go(i - 1)
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(METHODS.length - 1)
    else return
    e.preventDefault()
  }
  return (
    <div role="radiogroup" aria-label="만드는 방식" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {METHODS.map((m, i) => {
        const on = value === m.value
        return (
          <motion.button
            key={m.value}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(m.value)}
            onKeyDown={(e) => onKey(e, i)}
            whileHover={run ? { y: distance.lift + 1 } : undefined}
            whileTap={run ? { scale: 0.985 } : undefined}
            transition={springs.snappy}
            className="group relative isolate rounded-2xl p-[2px] text-left outline-none focus-visible:ring-4 focus-visible:ring-brand/30"
          >
            <span
              aria-hidden
              className={cx(
                'method-flow-glow absolute inset-x-6 top-4 -bottom-1 -z-10 rounded-2xl transition-opacity duration-500 motion-reduce:transition-none',
                on ? 'opacity-45' : 'opacity-0',
              )}
            />
            <span aria-hidden className="absolute inset-0 rounded-2xl bg-line transition-colors duration-200 group-hover:bg-brand/30" />
            <span
              aria-hidden
              className={cx(
                'method-flow absolute inset-0 rounded-2xl transition-opacity duration-300 motion-reduce:transition-none',
                on ? 'opacity-100' : 'opacity-0',
              )}
            />
            <span
              className={cx(
                'relative flex h-[84px] items-center gap-3.5 overflow-hidden rounded-[14px] px-4 transition-colors duration-300 motion-reduce:transition-none',
                on ? 'bg-[image:var(--gradient-spotlight)]' : 'bg-panel',
              )}
            >
              <motion.span
                aria-hidden
                animate={run && on ? { scale: [1, 1.22, 0.96, 1], rotate: [0, -12, 8, 0] } : { scale: 1, rotate: 0 }}
                transition={{ duration: 0.55, ease: 'easeOut' }}
                className={cx(
                  'inline-flex size-11 shrink-0 items-center justify-center rounded-xl transition-[background-color,color,box-shadow] duration-300 motion-reduce:transition-none',
                  on
                    ? 'bg-brand-gradient text-on-accent shadow-[0_8px_18px_-6px_rgb(108_71_255/0.65)]'
                    : 'bg-brand/[0.06] text-text-muted group-hover:text-brand',
                )}
              >
                <m.icon
                  size={22}
                  className="transition-transform duration-300 ease-out group-hover:-rotate-12 group-hover:scale-110 motion-reduce:transition-none"
                />
              </motion.span>
              <span className="min-w-0 flex-1">
                <span
                  className={cx(
                    'block text-[18px] leading-6 font-extrabold tracking-[-0.01em] transition-colors duration-200',
                    on ? 'text-text' : 'text-text-muted',
                  )}
                >
                  {m.title}
                </span>
                <span
                  className={cx(
                    'block text-[14px] leading-5 font-semibold break-keep transition-colors duration-200',
                    on ? 'text-text-muted' : 'text-text-faint',
                  )}
                >
                  {m.desc}
                </span>
              </span>
              <span aria-hidden className="flex size-6 shrink-0 items-center justify-center">
                <AnimatePresence initial={false}>
                  {on && (
                    <motion.span
                      initial={run ? { scale: 0, rotate: -90, opacity: 0 } : false}
                      animate={{ scale: 1, rotate: 0, opacity: 1 }}
                      exit={run ? { scale: 0, opacity: 0, transition: { duration: 0.12 } } : undefined}
                      transition={springs.gentle}
                      className="bg-brand-gradient inline-flex size-6 items-center justify-center rounded-full text-on-accent"
                    >
                      <Check size={14} strokeWidth={3.25} />
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
            </span>
          </motion.button>
        )
      })}
    </div>
  )
}
