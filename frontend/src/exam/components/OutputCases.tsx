import { cx } from '../../components/cx'
import { differingLines, parseOutputRun, type OutputBlock, type OutputCase } from '../../lib/outputCases'

const VERDICT_STYLE = { 일치: 'text-signal', 불일치: 'text-alert', 확인용: 'text-text-muted' } as const

function Lines({ block, marked, markClass }: { block: OutputBlock; marked?: Set<number>; markClass?: string }) {
  return (
    <div>
      <div className="mb-0.5 text-[13px] text-text-faint">{block.title}</div>
      {block.lines.length === 0 ? (
        <div className="text-text-faint">(출력 없음)</div>
      ) : (
        block.lines.map((l, i) => (
          <div key={i} className={cx('whitespace-pre-wrap break-all', marked?.has(i) && markClass)}>
            {l || ' '}
          </div>
        ))
      )}
    </div>
  )
}

function Case({ c }: { c: OutputCase }) {
  const get = (title: string) => c.blocks.find((b) => b.title === title)
  const input = get('입력')
  const expected = get('기대 출력')
  const actual = get('실제 출력')
  const stderr = get('표준 오류')
  const diff = c.verdict === '불일치' && expected && actual ? differingLines(expected.lines, actual.lines) : null
  return (
    <section className="mb-3">
      <div className={cx('font-bold', VERDICT_STYLE[c.verdict])}>
        ── {c.name}: {c.verdict}
        {c.reason && <span className="font-normal"> ({c.reason})</span>}
      </div>
      <div className="mt-1 flex flex-col gap-2 border-l border-line pl-3">
        {input && <Lines block={input} />}
        {expected && actual ? (
          <div className="grid grid-cols-2 gap-3">
            <Lines block={expected} marked={diff?.expected} markClass="bg-caution/10 text-caution" />
            <Lines block={actual} marked={diff?.actual} markClass="bg-alert/10 text-alert" />
          </div>
        ) : (
          actual && <Lines block={actual} />
        )}
        {stderr && <Lines block={stderr} />}
      </div>
    </section>
  )
}

/** 출력 비교형 실행 결과: 사례마다 입력, 기대·실제 출력(다른 줄 강조), 표준 오류를 보여 준다 */
export function OutputCases({ lines }: { lines: string[] }) {
  const run = parseOutputRun(lines)
  return (
    <>
      {run.head.map((l, i) => (
        <div key={i} className={cx('whitespace-pre-wrap', l.startsWith('$') ? 'text-text-faint' : 'text-alert')}>
          {l}
        </div>
      ))}
      {run.cases.map((c) => (
        <Case key={c.name} c={c} />
      ))}
      {run.tail.map((l, i) => (
        <div key={i} className="whitespace-pre-wrap text-alert">
          {l}
        </div>
      ))}
    </>
  )
}
