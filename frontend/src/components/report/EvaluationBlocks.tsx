// 실전 리포트(기업 담당자용)의 평가 블록: 요약 머리, 역량 표, 숨은 결함·감독·시간.
// 객관적이고 단정한 문서 톤이다. 격려나 코칭 문구는 넣지 않는다.
import { CircleAlert, CircleCheck, Clock, ShieldAlert, TriangleAlert } from 'lucide-react'
import type { Evaluation } from '../../api'
import { EVENT_LABEL } from '../../data/consoleSessions'
import { clip, evalRows, firstLine, focusView, positionText, proctorRows, timeUsage, type EvalRow } from '../../data/reportModels'
import { STATS } from '../../data/stats'
import { cx } from '../cx'
import { Panel } from '../ui'

const colorOf = (key: string) => STATS.find((s) => s.key === key)?.color ?? 'var(--color-brand)'
const turnLabel = (n: number) => `#T${String(n).padStart(2, '0')}`

/** 머리: 회차 안 위치, 고른 중점과 그 역량 점수, 강점과 위험 한 줄씩 */
export function EvaluationHead({ e }: { e: Evaluation }) {
  const position = positionText(e)
  const focus = focusView(e)
  const strength = firstLine(e.strengths)
  const risk = firstLine(e.risks)
  if (!position && !focus && !strength && !risk) return null
  return (
    <Panel
      reveal
      label="ASSESSMENT"
      title="평가 요약"
      className="col-span-12"
      bodyClassName="grid gap-6 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
    >
      <div className="flex min-w-0 flex-col gap-5">
        {position && (
          <div>
            <p className="label">회차 내 위치</p>
            <p data-testid="eval-position" className="tnum mt-1 text-[24px] leading-8 font-bold text-text">
              {position}
            </p>
          </div>
        )}
        {focus && (
          <div>
            <p className="label">중점 역량: {focus.label}</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {focus.rows.map((f) => (
                <li
                  key={f.key}
                  className="inline-flex items-center gap-2 rounded-md border border-brand/30 bg-brand-dim px-3 py-1.5 text-[14px]"
                >
                  <span className="font-semibold text-text">{f.name}</span>
                  <span className="tnum font-mono font-semibold text-brand">{f.score ?? '-'}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <dl className="flex min-w-0 flex-col gap-3">
        {strength && (
          <div className="flex items-start gap-2.5">
            <CircleCheck size={18} className="mt-0.5 shrink-0 text-signal" aria-hidden />
            <div className="min-w-0">
              <dt className="text-[13px] font-semibold text-text-muted">강점</dt>
              <dd className="text-[15px] leading-6 text-text">{strength}</dd>
            </div>
          </div>
        )}
        {risk && (
          <div className="flex items-start gap-2.5">
            <TriangleAlert size={18} className="mt-0.5 shrink-0 text-caution" aria-hidden />
            <div className="min-w-0">
              <dt className="text-[13px] font-semibold text-text-muted">위험</dt>
              <dd className="text-[15px] leading-6 text-text">{risk}</dd>
            </div>
          </div>
        )}
      </dl>
    </Panel>
  )
}

function Evidence({ row, onTurn }: { row: EvalRow; onTurn: (turn: number) => void }) {
  if (row.evidence.length === 0) return <span className="text-[13px] text-text-faint">근거 없음</span>
  return (
    <ul className="flex flex-col gap-1.5">
      {row.evidence.map((v) => (
        <li key={`${v.turn}-${v.quote}`} className="flex items-start gap-2">
          <button
            type="button"
            onClick={() => onTurn(v.turn)}
            aria-label={`대화 ${v.turn}번째 턴으로 이동`}
            className="mt-0.5 inline-flex h-7 shrink-0 items-center rounded-sm bg-info/12 px-2 font-mono text-[12px] text-info transition-colors hover:bg-info/20"
          >
            {turnLabel(v.turn)}
          </button>
          <q className="min-w-0 text-[14px] leading-6 text-text-muted">{clip(v.quote, 110)}</q>
        </li>
      ))}
    </ul>
  )
}

/** 역량 표: 점수와 만점, 근거 인용(누르면 대화 기록의 그 턴), 채점 모델 일치 */
export function EvaluationTable({ e, onTurn }: { e: Evaluation; onTurn: (turn: number) => void }) {
  const rows = evalRows(e)
  if (rows.length === 0) return null
  return (
    <Panel reveal label="COMPETENCY" title="역량별 평가" className="col-span-12" flush>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px]">
          <caption className="sr-only">역량별 점수, 근거, 채점 모델 일치 여부</caption>
          <thead>
            <tr>
              {['역량', '점수', '근거', '채점 모델'].map((h, i) => (
                <th
                  key={h}
                  scope="col"
                  className={cx('label h-9 pr-4 text-left font-medium', i === 0 && 'pl-4', i === 1 && 'w-[140px]', i === 3 && 'w-[128px]')}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className={cx('border-t border-line align-top', r.focus && 'bg-brand-dim/40')}>
                <th scope="row" className="py-3 pr-4 pl-4 text-left">
                  <span className="flex items-center gap-2 text-[15px] font-semibold text-text">
                    <span className="size-2 rounded-full" style={{ background: colorOf(r.key) }} aria-hidden />
                    {r.name}
                  </span>
                  {r.focus && (
                    <span className="mt-1 inline-block rounded-sm bg-brand/10 px-1.5 text-[12px] font-semibold text-brand">중점</span>
                  )}
                </th>
                <td className="py-3 pr-4">
                  <span className="tnum font-mono text-[15px] font-semibold text-text">
                    {r.score}
                    <span className="font-normal text-text-muted"> / {r.max}</span>
                  </span>
                  <span className="mt-1.5 block h-1.5 w-full overflow-hidden rounded-full bg-panel-raised" aria-hidden>
                    <span
                      className="block h-full origin-left rounded-full"
                      style={{ width: `${r.ratio * 100}%`, background: colorOf(r.key) }}
                    />
                  </span>
                </td>
                <td className="py-3 pr-4">
                  <Evidence row={r} onTurn={onTurn} />
                </td>
                <td className="py-3 pr-4">
                  {r.split ? (
                    <span className="inline-flex items-center gap-1 rounded-sm bg-caution/12 px-2 py-0.5 text-[13px] font-semibold whitespace-nowrap text-caution">
                      <CircleAlert size={13} aria-hidden /> 판정 엇갈림
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[13px] whitespace-nowrap text-text-muted">
                      <CircleCheck size={13} className="text-signal" aria-hidden /> 일치
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}

/** 숨은 결함, 감독 이벤트 요약, 시간 사용 */
export function EvaluationFacts({ e }: { e: Evaluation }) {
  const proctor = proctorRows(e, (t) => (EVENT_LABEL as Record<string, string>)[t] ?? t)
  const time = timeUsage(e)
  const hidden = e.hiddenFlawCaught
  if (hidden == null && !e.proctor && !time) return null
  return (
    <Panel reveal label="FACTS" title="확인 사항" className="col-span-12" bodyClassName="grid gap-6 @4xl:grid-cols-3">
      {hidden != null && (
        <div>
          <p className="label">숨은 결함</p>
          <p
            data-testid="eval-hidden"
            className={cx('mt-1 flex items-center gap-1.5 text-[16px] font-semibold', hidden ? 'text-signal' : 'text-alert')}
          >
            {hidden ? <CircleCheck size={17} aria-hidden /> : <CircleAlert size={17} aria-hidden />}
            {hidden ? '찾아냄' : '찾지 못함'}
          </p>
        </div>
      )}
      {e.proctor && (
        <div>
          <p className="label flex items-center gap-1">
            <ShieldAlert size={13} aria-hidden /> 감독 이벤트
          </p>
          <p data-testid="eval-proctor-total" className="tnum mt-1 text-[16px] font-semibold text-text">
            총 {e.proctor.total}건
          </p>
          {proctor.length > 0 && (
            <ul className="mt-1.5 flex flex-col gap-0.5">
              {proctor.map((p) => (
                <li key={p.type} className="flex justify-between gap-3 text-[14px] text-text-muted">
                  <span>{p.label}</span>
                  <span className="tnum font-mono">{p.count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {time && (
        <div>
          <p className="label flex items-center gap-1">
            <Clock size={13} aria-hidden /> 시간 사용
          </p>
          <p data-testid="eval-time" className="tnum mt-1 text-[16px] font-semibold text-text">
            {time.used}
            {time.limit ? ` / ${time.limit}` : ''}
          </p>
          {time.ratio != null && (
            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-panel-raised" aria-hidden>
              <span className="block h-full rounded-full bg-brand" style={{ width: `${time.ratio * 100}%` }} />
            </span>
          )}
          <p className="mt-1.5 text-[14px] text-text-muted">{time.autoSubmitted ? '제한 시간이 끝나 자동 제출됨' : '직접 제출함'}</p>
        </div>
      )}
    </Panel>
  )
}
