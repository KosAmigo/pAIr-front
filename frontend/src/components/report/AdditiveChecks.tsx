// 가산식 리포트의 체크 표시: 근거 칩, 항목별 체크 표(보여 준 것), 큰 감점, 결과 R 설명.
import { CircleAlert, CircleCheck, CircleMinus, CircleSlash, Paperclip, MessageSquareReply } from 'lucide-react'
import type { ReactNode } from 'react'
import type { ReportItem } from '../../api'
import { evidenceKind, itemView, type GainRow, type GainTone, type ResultView } from '../../data/additiveReport'
import { cx } from '../cx'
import { Panel } from '../ui'

const TONE: Record<GainTone, { cls: string; icon: ReactNode }> = {
  good: { cls: 'text-signal', icon: <CircleCheck size={14} aria-hidden /> },
  part: { cls: 'text-caution', icon: <CircleAlert size={14} aria-hidden /> },
  none: { cls: 'text-text-muted', icon: <CircleMinus size={14} aria-hidden /> },
  warn: { cls: 'text-caution', icon: <CircleAlert size={14} aria-hidden /> },
  // 회색 위 회색은 읽기 어려워서(대비 4.5:1) 해당 없음도 muted 글자를 쓴다. 아이콘 모양으로 구분한다
  skip: { cls: 'text-text-muted', icon: <CircleSlash size={14} aria-hidden /> },
}

// 칩은 눈에 보이는 크기가 작아서 ::after 로 누르는 영역만 넓힌다(위아래 6px). 옆 칩과 겹치지 않게 칩 사이 간격을 6px 둔다
const CHIP_HIT = 'relative after:absolute after:-inset-x-0.5 after:-inset-y-1.5 after:content-[""]'
const CHIP_PRESS = 'transition-[background-color,transform] duration-150 active:scale-[0.96] motion-reduce:active:scale-100'

/** 근거 칩. #T번호는 대화로, 후속 Q번호는 후속 답으로, 파일명은 파일 칩, 그 외는 회색 일반 글자 */
export function EvidenceChips({
  evidence,
  onTurn,
  onFollowup,
}: {
  evidence: string[]
  onTurn: (turn: number) => void
  onFollowup?: (q: number) => void
}) {
  if (evidence.length === 0) return null
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-2">
      {evidence.map((raw) => {
        const k = evidenceKind(raw)
        if (k.kind === 'turn')
          return (
            <button
              key={raw}
              type="button"
              onClick={() => onTurn(k.turn)}
              aria-label={`대화 ${k.turn}번째 턴으로 이동`}
              className={cx(CHIP_HIT, CHIP_PRESS, 'rounded-sm bg-info/12 px-1.5 font-mono text-[12px] text-info hover:bg-info/20')}
            >
              #T{String(k.turn).padStart(2, '0')}
            </button>
          )
        if (k.kind === 'followup')
          return (
            <button
              key={raw}
              type="button"
              onClick={() => onFollowup?.(k.q)}
              aria-label={`후속 질문 ${k.q}번 답으로 이동`}
              className={cx(
                CHIP_HIT,
                CHIP_PRESS,
                'inline-flex items-center gap-1 rounded-sm bg-brand/10 px-1.5 text-[12px] font-semibold text-brand hover:bg-brand/20',
              )}
            >
              <MessageSquareReply size={12} aria-hidden /> 후속 Q{k.q}
            </button>
          )
        if (k.kind === 'file')
          return (
            <span key={raw} className="inline-flex items-center gap-1 rounded-sm bg-panel-raised px-1.5 font-mono text-[12px] text-text">
              <Paperclip size={12} className="text-text-muted" aria-hidden /> {k.name}
            </span>
          )
        return (
          <span key={raw} className="text-[13px] text-pretty text-text-muted">
            {k.text}
          </span>
        )
      })}
    </div>
  )
}

function GainLine({
  g,
  onTurn,
  onFollowup,
  showModels,
}: {
  g: GainRow
  onTurn: (t: number) => void
  onFollowup?: (q: number) => void
  showModels: boolean
}) {
  const t = TONE[g.tone]
  return (
    <tr className="border-t border-line align-top">
      <td className="w-12 py-2.5 pr-3 pl-7 font-mono text-[12px] text-text-muted">{g.code}</td>
      <td className={cx('py-2.5 pr-4 text-[14px] leading-6', g.tone === 'good' || g.tone === 'part' ? 'text-text' : 'text-text-muted')}>
        {g.label}
      </td>
      <td className="py-2.5 pr-4">
        <span data-testid="check-status" className={cx('inline-flex items-center gap-1 text-[13px] font-semibold', t.cls)}>
          {t.icon} {g.statusText}
        </span>
      </td>
      <td className="tnum py-2.5 pr-4 text-right font-mono text-[14px] whitespace-nowrap">
        {g.tone === 'skip' ? (
          <span className="text-text-muted" aria-label="점수 없음">
            -
          </span>
        ) : (
          <span className={g.got > 0 ? 'font-semibold text-text' : 'text-text-muted'}>
            {g.got}
            <span className="font-normal text-text-muted">/{g.max}</span>
          </span>
        )}
      </td>
      <td className="py-2.5 pr-4">
        {g.reason && <p className="text-[14px] leading-6 text-pretty text-text-muted">{g.reason}</p>}
        <EvidenceChips evidence={g.evidence} onTurn={onTurn} onFollowup={onFollowup} />
        {showModels && g.tone === 'part' && g.judges && g.judges.length > 0 && (
          <ul className="mt-1.5 space-y-0.5 border-l border-line pl-2.5">
            {g.judges.map((j) => (
              <li key={j.judge} className="text-[13px] leading-5 text-text-muted">
                <span className="font-mono">{j.model}</span> {j.violated ? '보인다고 판정' : '안 보인다고 판정'}
              </li>
            ))}
          </ul>
        )}
      </td>
    </tr>
  )
}

/** 항목 하나의 펼침: 보여 준 것(받은 점수) 표와 큰 감점. showModels 는 채점 모델별 판정(자가진단에서는 숨김) */
export function AdditiveDetail({
  item,
  onTurn,
  onFollowup,
  showModels,
}: {
  item: ReportItem
  onTurn: (t: number) => void
  onFollowup?: (q: number) => void
  showModels: boolean
}) {
  const v = itemView(item)
  return (
    <div className="bg-panel-sunken pb-1">
      {v.gains.length > 0 && (
        <table className="w-full">
          <caption className="sr-only">{item.name}에서 보여 준 것과 받은 점수</caption>
          <thead>
            <tr>
              {['CODE', '보여 준 것', '상태', '받은 점수', '이유와 근거'].map((h, i) => (
                <th
                  key={h}
                  scope="col"
                  className={cx(
                    'h-8 pr-4 text-left text-[13px] font-semibold whitespace-nowrap text-text-muted',
                    i === 0 && 'w-16 pl-7',
                    i === 3 && 'text-right',
                  )}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="fx-rows">
            {v.gains.map((g) => (
              <GainLine key={g.code} g={g} onTurn={onTurn} onFollowup={onFollowup} showModels={showModels} />
            ))}
          </tbody>
        </table>
      )}
      {v.scaledLoss > 0 && (
        <p className="border-t border-line px-7 py-2.5 text-[14px] leading-6 text-text-muted">
          결과가 낮아서 이 항목의 과정 점수가 {v.scaledLoss}점 줄었어요. 받은 점수 합 {v.gotRaw}점에서 계산했어요.
        </p>
      )}
      {v.penalties.length > 0 && (
        <div className="border-t border-line px-7 py-2.5">
          <p className="text-[13px] font-semibold text-text-muted">큰 감점</p>
          <ul className="mt-1 space-y-1.5">
            {v.penalties.map((p) => (
              <li key={p.code} className="flex items-start gap-2 text-[14px] leading-6">
                <span className="mt-0.5 w-8 shrink-0 font-mono text-[12px] text-text-muted">{p.code}</span>
                <div className="min-w-0 flex-1">
                  <span className={p.hit ? 'font-semibold text-alert' : 'text-text-muted'}>
                    {p.label}: {p.hit ? `해당됨, -${p.cut}점` : '해당 안 됨'}
                  </span>
                  {p.hit && p.reason && <p className="text-text-muted">{p.reason}</p>}
                  {p.hit && <EvidenceChips evidence={p.evidence} onTurn={onTurn} onFollowup={onFollowup} />}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      {v.gains.length === 0 && v.penalties.length === 0 && v.scaledLoss === 0 && (
        <p className="px-7 py-3 text-[14px] text-text-muted">이 항목에서 판정한 체크가 없어요.</p>
      )}
    </div>
  )
}

/** 결과 R이 과정 점수를 얼마나 묶었는지 한 줄 */
export function ResultBanner({ result }: { result: ResultView }) {
  return (
    <Panel
      reveal
      label="RESULT"
      title="결과와 과정 점수"
      className="col-span-12"
      bodyClassName="grid items-center gap-x-8 gap-y-3 @3xl:grid-cols-[minmax(0,320px)_minmax(0,1fr)]"
    >
      <div>
        <div className="flex items-baseline gap-3">
          <span data-testid="result-score" className="tnum font-mono text-[24px] leading-8 font-bold text-text">
            {result.got}
            <span className="text-[16px] font-normal text-text-muted">/{result.max}</span>
          </span>
          <span data-testid="result-g" className="tnum font-mono text-[13px] text-text-muted">
            g {result.g.toFixed(2)}
          </span>
        </div>
        <span
          className="mt-2 block h-1.5 overflow-hidden rounded-full bg-panel-raised"
          role="img"
          aria-label={`결과 ${Math.round(result.ratio * 100)}%`}
        >
          <span className="block h-full rounded-full bg-brand" style={{ width: `${result.ratio * 100}%` }} />
        </span>
      </div>
      <p className="text-[15px] leading-6 text-pretty text-text-muted">{result.line}</p>
    </Panel>
  )
}
