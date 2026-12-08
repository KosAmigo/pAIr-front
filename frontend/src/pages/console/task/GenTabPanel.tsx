import { AnimatePresence, motion, type Variants } from 'motion/react'
import { ChevronRight, Lock } from 'lucide-react'
import { RequirementsView } from '../../../components/RequirementsView'
import type { ContentBlock, ContentSection } from '../../../data/taskGenJobs'
import { panelId, rise, tabId } from './genShared'

const slide: Variants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 28, filter: 'blur(6px)' }),
  center: {
    opacity: 1,
    x: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1], when: 'beforeChildren', staggerChildren: 0.06 },
  },
  exit: (dir: number) => ({ opacity: 0, x: dir * -28, filter: 'blur(6px)', transition: { duration: 0.16, ease: 'easeIn' } }),
}

export function TabPanel({ id, dir, children }: { id: string; dir: number; children: React.ReactNode }) {
  return (
    <AnimatePresence mode="wait" custom={dir}>
      <motion.div
        key={id}
        role="tabpanel"
        id={panelId(id)}
        aria-labelledby={tabId(id)}
        tabIndex={0}
        custom={dir}
        variants={slide}
        initial="enter"
        animate="center"
        exit="exit"
        className="flex flex-col gap-6 outline-none focus-visible:ring-4 focus-visible:ring-brand/30"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  )
}

export const ReviewBadge = () => (
  <span className="inline-flex h-5 items-center gap-1 rounded-full bg-caution/15 px-2 text-[12px] font-bold text-caution">
    <Lock size={11} aria-hidden /> 검수용
  </span>
)

export function SectionBody({ s, working }: { s: ContentSection; working: boolean }) {
  if (!s.ready) {
    return (
      <motion.p
        variants={rise}
        className={`flex min-h-24 items-center justify-center text-[15px] font-semibold text-text-faint ${working ? 'animate-pulse motion-reduce:animate-none' : ''}`}
      >
        아직 만들지 않았어요
      </motion.p>
    )
  }
  return (
    <>
      {s.adminOnly && (
        <motion.p variants={rise} className="flex items-center gap-2 text-[13px] font-semibold text-text-muted">
          <ReviewBadge /> 관리자만 보는 내용이에요
        </motion.p>
      )}
      {s.blocks.length === 0 && (
        <motion.p variants={rise} className="text-[14px] text-text-muted">
          나온 내용이 아직 없어요.
        </motion.p>
      )}
      {[s.blocks.filter((b) => b.size === 'short'), s.blocks.filter((b) => b.size !== 'short')].map((group, gi) =>
        group.length === 0 ? null : (
          <div key={gi} className={gi === 0 ? 'grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3' : 'flex flex-col gap-5'}>
            {group.map((b) => (
              <motion.div key={b.label} variants={rise} className="min-w-0">
                <p className="flex items-center gap-2 border-b border-line pb-1 text-[12px] font-extrabold tracking-[0.04em] text-brand">
                  {b.label}
                  {b.adminOnly && <ReviewBadge />}
                </p>
                <BlockBody b={b} />
              </motion.div>
            ))}
          </div>
        ),
      )}
    </>
  )
}

function BlockBody({ b }: { b: ContentBlock }) {
  if (b.label === '요구사항') return <RequirementsView lines={b.lines} className="mt-2" />
  if (b.size === 'doc') {
    return (
      <details data-testid="notes-doc" className="group mt-2 rounded-lg border border-line bg-panel">
        <summary className="flex h-10 cursor-pointer list-none items-center gap-2 px-3 text-[14px] font-semibold text-text-muted outline-none hover:text-text focus-visible:ring-4 focus-visible:ring-brand/30 [&::-webkit-details-marker]:hidden">
          <ChevronRight
            size={16}
            aria-hidden
            className="transition-transform duration-200 group-open:rotate-90 motion-reduce:transition-none"
          />
          <span className="group-open:hidden">펼쳐서 보기</span>
          <span className="hidden group-open:inline">접기</span>
        </summary>
        <pre className="max-h-[480px] overflow-auto border-t border-line px-4 py-3 font-sans text-[14px] leading-7 font-medium break-words whitespace-pre-wrap text-text">
          {b.lines.join('\n')}
        </pre>
      </details>
    )
  }
  if (b.lines.length === 1) return <p className="mt-2 text-[15px] leading-7 break-keep whitespace-pre-line text-text">{b.lines[0]}</p>
  return (
    <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-[15px] leading-7 break-keep whitespace-pre-line text-text marker:text-text-faint">
      {b.lines.map((l, i) => (
        <li key={`${i}-${l}`}>{l}</li>
      ))}
    </ul>
  )
}
