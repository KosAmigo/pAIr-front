import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { springs, useShouldAnimate } from '../../lib/motion'
import { cx } from '../cx'

/**
 * 자리마다 위·아래로 굴러가는 숫자 (DESIGN.md §3.7). 커지면 아래에서 올라오고, 작아지면 위에서 내려온다.
 * transform·opacity 만 움직인다. 화면 낭독기는 최종값만 읽고, 움직임 줄이기에서는 바로 바뀐다.
 */
export function RollingNumber({ value, className }: { value: number; className?: string }) {
  const run = useShouldAnimate({ essential: true })
  const [seen, setSeen] = useState({ v: value, dir: 1 })
  if (seen.v !== value) setSeen({ v: value, dir: value > seen.v ? 1 : -1 }) // 렌더 중 파생 상태: 방향만 기억
  const dir = seen.dir
  const digits = String(value).split('')
  return (
    <span className={cx('tnum relative inline-flex', className)}>
      <span aria-hidden className="inline-flex">
        {digits.map((d, i) => (
          <span key={digits.length - 1 - i} className="relative inline-block h-[1.3em] w-[1ch] overflow-hidden leading-[1.3em]">
            <AnimatePresence initial={false} custom={dir} mode="popLayout">
              <motion.span
                key={d}
                custom={dir}
                variants={{
                  enter: (k: number) => ({ y: `${k * 100}%`, opacity: 0 }),
                  center: { y: '0%', opacity: 1 },
                  exit: (k: number) => ({ y: `${-k * 100}%`, opacity: 0 }),
                }}
                initial={run ? 'enter' : false}
                animate="center"
                exit={run ? 'exit' : undefined}
                transition={springs.snappy}
                className="block text-center"
              >
                {d}
              </motion.span>
            </AnimatePresence>
          </span>
        ))}
      </span>
      <span className="sr-only">{value}</span>
    </span>
  )
}
