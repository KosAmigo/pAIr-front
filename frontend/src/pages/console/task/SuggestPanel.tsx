// AI 추천 결과 (직접 만들기). 추천을 요청하는 버튼은 부모 폼의 주제 칸 옆에 있다.
// 요청하면 반짝이는 자리 3개 → 추천 카드 3개(함정 유형 칩 → 상황 → 함정 → 역량 칩 한 줄. why 는 마우스를 올리면 title). 카드를 누르면 onPick.
// 입력한 주제를 AI 가 다르게 이해했으면(topicCheck.ok=false) 카드 위에 확인 박스를 먼저 보여 준다.
// 받은 목록과 고른 카드는 부모(useSuggestions)가 직군별로 들고 있어서 직군을 바꿨다 돌아와도 그대로다.
import { AnimatePresence, motion } from 'motion/react'
import { Check, CircleAlert, Zap, MessageCircleQuestion } from 'lucide-react'
import { cx } from '../../../components/cx'
import { Button } from '../../../components/ui'
import { Spotlight } from '../../../components/fx'
import { STATS } from '../../../data/dashboard'
import { needsTopicCheck, topicCheckText, visibleSuggestions, type Suggestion, type TrackSuggest } from '../../../data/taskGen'
import { distance, springs, stagger, useShouldAnimate } from '../../../lib/motion'

type Props = {
  state: TrackSuggest | undefined
  loading: boolean
  error: string | null
  onPick: (s: Suggestion) => void
  onAcceptTopic: () => void
  onFixTopic: () => void
}

export function SuggestPanel({ state, loading, error, onPick, onAcceptTopic, onFixTopic }: Props) {
  const items = visibleSuggestions(state)
  const animate = useShouldAnimate()
  const check = needsTopicCheck(state) ? state?.topicCheck : null
  if (!loading && !error && !check && !items) return null
  return (
    <section aria-label="AI 추천">
      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-alert/30 bg-panel px-3 py-2 text-[14px] leading-6 break-keep text-text">
          <CircleAlert size={17} className="mt-0.5 shrink-0 text-alert" aria-hidden /> {error}
        </p>
      )}

      <div aria-live="polite" aria-busy={loading}>
        {loading ? (
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-3" aria-label="추천을 만드는 중">
            {[0, 1, 2].map((i) => (
              <li key={i} className="shimmer flex min-h-[243px] flex-col gap-3 rounded-2xl border border-brand/20 bg-panel p-5">
                <span className="h-7 w-20 rounded-full bg-panel-raised" />
                <span className="h-5 w-4/5 rounded bg-panel-raised" />
                <span className="mt-auto h-[84px] w-full rounded-xl bg-panel-raised" />
                <span className="h-6 w-28 rounded-full bg-panel-raised" />
              </li>
            ))}
          </ul>
        ) : (
          <>
            {check && state && (
              <div role="group" aria-label="주제 확인" className="rounded-xl border border-caution/40 bg-caution/8 p-4">
                <p className="flex items-start gap-2 text-[15px] leading-6 font-semibold break-keep text-text">
                  <MessageCircleQuestion size={18} className="mt-0.5 shrink-0 text-caution" aria-hidden />
                  {topicCheckText(state.askedTopic, check)}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="primary" onClick={onAcceptTopic}>
                    이대로 보기
                  </Button>
                  <Button variant="secondary" onClick={onFixTopic}>
                    주제 고치기
                  </Button>
                </div>
              </div>
            )}
            {items && (
              <>
                {items.length === 0 && <p className="text-[14px] text-text-muted">추천이 비어 있어요. 다시 눌러 보세요.</p>}
                <AnimatePresence mode="popLayout">
                  <ul key={items.map((s) => s.situation).join('|')} className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    {items.map((s, i) => (
                      <motion.li
                        key={s.situation}
                        initial={animate ? { opacity: 0, y: distance.app * 2, scale: 0.94 } : false}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        whileHover={animate ? { y: distance.lift } : undefined}
                        transition={{ ...springs.gentle, delay: i * stagger.normal * 2 }}
                        className="flex"
                      >
                        <SuggestCard s={s} i={i} on={state?.picked === s.situation} dim={!!state?.picked && state.picked !== s.situation} onPick={() => onPick(s)} />
                      </motion.li>
                    ))}
                  </ul>
                </AnimatePresence>
              </>
            )}
          </>
        )}
      </div>
    </section>
  )
}

/** 역량 칩: STATS 의 이름과 색을 옅게. 한 줄에 두고 넘치면 말줄임 */
export function CompetencyChips({ keys }: { keys: string[] }) {
  const list = keys.map((k) => STATS.find((s) => s.key === k)).filter((s): s is (typeof STATS)[number] => !!s).slice(0, 2)
  return (
    <span className="flex min-w-0 flex-nowrap items-center gap-1.5 overflow-hidden">
      {list.map((st) => (
        <span
          key={st.key}
          style={{ backgroundColor: `color-mix(in srgb, ${st.color} 14%, transparent)` }}
          className="inline-flex h-6 min-w-0 shrink items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold text-text"
        >
          <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: st.color, boxShadow: `0 0 6px ${st.color}` }} />
          <span className="truncate">{st.name}</span>
        </span>
      ))}
    </span>
  )
}

/** 카드마다 다른 색 번짐(브랜드색 계열 3가지): 보라, 파랑, 연보라 */
const HUES = [
  ['139 92 246', '47 91 234'],
  ['47 91 234', '139 92 246'],
  ['168 85 247', '99 102 241'],
] as const

/** 카드 전체가 누르는 곳. 위에서부터 함정 유형 → 상황 → 함정 → 역량. why 는 마우스를 올리면 title 로만 */
function SuggestCard({ s, i, on, dim, onPick }: { s: Suggestion; i: number; on: boolean; dim: boolean; onPick: () => void }) {
  const [a, b] = HUES[i % HUES.length]
  const animate = useShouldAnimate()
  return (
    <div
      data-on={on}
      style={{ ['--sg-a' as string]: a, ['--sg-b' as string]: b }}
      className={cx(
        'sg-card group w-full rounded-2xl p-[1.5px] transition-[opacity,transform,box-shadow] duration-300 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand/30',
        dim && 'scale-[0.98] opacity-75 hover:scale-100 hover:opacity-100',
      )}
    >
      <Spotlight
        as="button"
        type="button"
        onClick={onPick}
        aria-pressed={on}
        title={s.why || undefined}
        className="relative flex h-full min-h-[240px] w-full cursor-pointer flex-col gap-3 overflow-hidden rounded-[14.5px] bg-panel p-5 text-left outline-none"
      >
        <span aria-hidden className="sg-aurora" />
        <span aria-hidden className="sg-shine" />
        <span className="relative z-10 flex items-center justify-between gap-2">
          <span className="inline-flex h-7 max-w-full items-center gap-1.5 rounded-full border border-brand/30 bg-brand-dim px-2.5 text-[13px] font-bold">
            <Zap size={13} aria-hidden className="shrink-0 text-brand" fill="currentColor" />
            <span className="text-brand-gradient truncate">{s.trapType || '함정'}</span>
          </span>
          {on && (
            <motion.span
              initial={animate ? { scale: 0, rotate: -40 } : false}
              animate={{ scale: 1, rotate: 0 }}
              transition={springs.gentle}
              className="bg-brand-gradient inline-flex size-7 shrink-0 items-center justify-center rounded-full text-on-accent shadow-[0_6px_14px_-4px_rgb(108_71_255/0.7)]"
              aria-hidden
            >
              <Check size={15} strokeWidth={3} />
            </motion.span>
          )}
        </span>
        <span className="relative z-10 text-[16px] leading-6 font-bold break-keep text-balance text-text">{s.situation}</span>
        <span className="relative z-10 mt-auto flex flex-col gap-1 rounded-xl bg-panel-raised p-3">
          <span className="text-[12px] font-bold text-text-muted">함정</span>
          <span className="text-[14px] leading-6 font-medium break-keep text-pretty text-text">{s.trap}</span>
        </span>
        <span className="relative z-10">
          <CompetencyChips keys={s.competencies} />
        </span>
      </Spotlight>
    </div>
  )
}
