import { useMemo } from 'react'
import { parseCsv } from '../lib/csv'

/** csv 파일을 표로만 보여 준다(고칠 수 없음). 첫 줄은 머리글. 아주 큰 파일은 앞 1000줄만 그린다. */
const MAX_ROWS = 1000

export function CsvTable({ text }: { text: string }) {
  const rows = useMemo(() => parseCsv(text), [text])
  if (rows.length === 0) {
    return <div className="flex h-full items-center justify-center bg-panel-sunken text-[14px] text-text-muted">비어 있는 파일이에요</div>
  }
  const [head, ...body] = rows
  const shown = body.slice(0, MAX_ROWS)
  return (
    <div className="h-full overflow-auto bg-panel-sunken p-4">
      <table className="min-w-full border-collapse text-[14px] text-text">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i} className="sticky top-0 border border-line bg-panel-raised px-3 py-2 text-left font-semibold whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((r, i) => (
            <tr key={i} className="odd:bg-panel even:bg-panel-sunken">
              {head.map((_, j) => (
                <td key={j} className="border border-line px-3 py-1.5 align-top whitespace-pre-wrap">
                  {r[j] ?? ''}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {body.length > MAX_ROWS && (
        <p className="mt-3 text-[13px] text-text-muted">
          앞 {MAX_ROWS}줄만 보여 드려요. (전체 {body.length}줄)
        </p>
      )}
    </div>
  )
}
