import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { AttemptSummary } from '../../api'
import { attemptLanguage, dayLabel, isScored } from '../../data/dashboardSummary'
import { baseTaskId } from '../../data/taskBoard'
import { LANGUAGE_LABEL } from '../../lib/taskLanguages'
import { Button } from '../ui'

const SHOWN = 8

function statusText(a: AttemptSummary): string {
  if (isScored(a)) return ''
  if (a.status === 'DONE') return a.legacyReport ? '옛 채점 방식' : '점수 없음'
  if (a.status === 'SCORING') return '채점 중'
  if (a.status === 'FOLLOWUP') return '후속 질문 단계'
  if (a.status === 'ERROR') return '채점 오류'
  return '풀이 중'
}

/** 최근 응시 목록. 과제 이름을 누르면 그 과제만 걸러 본다(언어판은 기준 과제 하나) */
export function RecentAttempts({ rows, onPickTask }: { rows: AttemptSummary[]; onPickTask: (baseId: string) => void }) {
  const [all, setAll] = useState(false)
  const shown = all ? rows : rows.slice(0, SHOWN)
  return (
    <div>
      <ul className="flex flex-col divide-y divide-line/60">
        {shown.map((a) => {
          const lang = attemptLanguage(a)
          const scored = isScored(a)
          return (
            <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 py-1.5">
              <span className="tnum w-[88px] shrink-0 font-mono text-[14px] text-text-muted">{dayLabel(a.startedAt)}</span>
              <button
                type="button"
                onClick={() => onPickTask(baseTaskId(a.taskId))}
                title="이 과제만 보기"
                className="min-h-10 min-w-0 flex-1 truncate text-left text-[15px] font-semibold text-text transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-brand"
              >
                {a.taskTitle}
              </button>
              {lang && (
                <span className="rounded-full bg-panel-raised px-2.5 py-0.5 text-[12px] font-semibold text-text-muted">
                  {LANGUAGE_LABEL[lang]}판
                </span>
              )}
              {scored ? (
                <span className="tnum w-16 text-right font-mono text-[16px] font-semibold text-text">
                  {a.total}
                  <span className="text-[12px] text-text-faint">/100</span>
                </span>
              ) : (
                <span className="w-24 text-right text-[13px] text-text-muted">{statusText(a)}</span>
              )}
              <Link
                to={`/report/${encodeURIComponent(a.id)}`}
                className="inline-flex min-h-10 min-w-[84px] items-center justify-end text-[14px] font-semibold text-text-muted transition-colors hover:text-brand"
              >
                리포트 보기
              </Link>
            </li>
          )
        })}
      </ul>
      {rows.length > SHOWN && (
        <Button variant="ghost" className="mt-3 min-h-10 min-w-[140px]" aria-expanded={all} onClick={() => setAll((v) => !v)}>
          {all ? '접기' : `전체 ${rows.length}건 보기`}
        </Button>
      )}
    </div>
  )
}
