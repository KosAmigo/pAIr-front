// 상세 탭 안의 내용. 탭을 바꾸면 방향(오른쪽 탭이면 오른쪽에서, 왼쪽이면 왼쪽에서)으로 슬라이드 + 페이드 + 살짝 블러로 바뀌고,
// 안의 덩어리는 차례로 들어온다(stagger). 움직임 줄이기에서는 MotionConfig(reducedMotion="user")가 이동·블러를 끄고 페이드만 남긴다.
import { AnimatePresence, motion, type Variants } from 'motion/react'
import { Lock } from 'lucide-react'
import { RequirementsView } from '../../../components/RequirementsView'
import type { ContentSection } from '../../../data/taskGenJobs'
import { panelId, tabId } from './GenTabs'

const slide: Variants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 28, filter: 'blur(6px)' }),
  center: { opacity: 1, x: 0, filter: 'blur(0px)', transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1], when: 'beforeChildren', staggerChildren: 0.06 } },
  exit: (dir: number) => ({ opacity: 0, x: dir * -28, filter: 'blur(6px)', transition: { duration: 0.16, ease: 'easeIn' } }),
}
export const rise: Variants = {
  enter: { opacity: 0, y: 12 },
  center: { opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] } },
}

export function TabPanel({ id, dir, children }: { id: string; dir: number; children: React.ReactNode }) {
  return (
    <AnimatePresence mode="wait" custom={dir}>
      <motion.div key={id} role="tabpanel" id={panelId(id)} aria-labelledby={tabId(id)} tabIndex={0} custom={dir} variants={slide} initial="enter" animate="center" exit="exit" className="flex flex-col gap-6 outline-none focus-visible:ring-4 focus-visible:ring-brand/30">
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

/** 단계 하나의 내용. 아직 안 나왔으면 자리 표시 한 줄(만드는 중이면 은은하게 맥동) */
export function SectionBody({ s, working }: { s: ContentSection; working: boolean }) {
  if (!s.ready) {
    return (
      <motion.p variants={rise} className={`flex min-h-24 items-center justify-center text-[15px] font-semibold text-text-faint ${working ? 'animate-pulse motion-reduce:animate-none' : ''}`}>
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
      {s.blocks.length === 0 && <motion.p variants={rise} className="text-[14px] text-text-muted">나온 내용이 아직 없어요.</motion.p>}
      {s.blocks.map((b) => (
        <motion.div key={b.label} variants={rise}>
          <p className="flex items-center gap-2 text-[13px] font-bold text-text-muted">
            {b.label}
            {b.adminOnly && <ReviewBadge />}
          </p>
          {b.label === '요구사항' ? (
            <RequirementsView lines={b.lines} className="mt-2" />
          ) : b.lines.length === 1 ? (
            <p className="mt-1.5 text-[15px] leading-7 break-keep text-text">{b.lines[0]}</p>
          ) : (
            <ul className="mt-1.5 flex list-disc flex-col gap-1.5 pl-5 text-[15px] leading-7 break-keep text-text marker:text-text-faint">
              {b.lines.map((l, i) => (
                <li key={`${i}-${l}`}>{l}</li>
              ))}
            </ul>
          )}
        </motion.div>
      ))}
    </>
  )
}
