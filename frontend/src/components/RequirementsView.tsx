import { useMemo } from 'react'
import { cx } from './cx'
import {
  hasStructure,
  methodOf,
  parseRequirements,
  splitCalls,
  splitSignature,
  type ReqExample,
  type ReqSample,
  type ReqTable,
} from '../data/requirements'

const code = 'font-mono text-[13px] leading-5'

function Signature({ sig }: { sig: string }) {
  const { before, name, after } = splitSignature(sig)
  return (
    <code className={cx(code, 'block break-all whitespace-pre-wrap text-text-muted')}>
      {before}
      {name && <b className="font-bold text-brand">{name}</b>}
      {after}
    </code>
  )
}

function Input({ text }: { text: string }) {
  const parts = splitCalls(text)
  return (
    <span className="flex flex-col gap-0.5">
      {parts.map((p, i) =>
        p.kind === 'call' ? (
          <code key={i} className={cx(code, 'break-all whitespace-pre-wrap text-text')}>
            {p.text}
          </code>
        ) : parts.length === 1 ? (
          <code key={i} className={cx(code, 'break-all whitespace-pre-wrap text-text')}>
            {p.text}
          </code>
        ) : (
          <span key={i} className="text-[12px] leading-5 break-keep text-text-muted">
            {p.text}
          </span>
        ),
      )}
    </span>
  )
}

function OldExamples({ examples }: { examples: ReqExample[] }) {
  return (
    <section aria-label="예시" className="flex flex-col gap-2">
      <h4 className="text-[13px] font-bold text-text-muted">예시</h4>
      <div className="overflow-hidden rounded-xl border border-line">
        <table className="w-full border-collapse text-left">
          <thead className="@max-sm:sr-only">
            <tr className="bg-panel-raised/70 text-[12px] font-bold text-text-muted">
              <th scope="col" className="w-[62%] px-3.5 py-2 font-bold">
                입력
              </th>
              <th scope="col" className="px-3.5 py-2 font-bold">
                결과
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {examples.map((e, i) => (
              <tr key={i} data-testid="req-example" className="align-top @max-sm:block @max-sm:px-3.5 @max-sm:py-2.5">
                <td
                  data-label="입력"
                  className="px-3.5 py-2.5 @max-sm:block @max-sm:p-0 @max-sm:before:mb-0.5 @max-sm:before:block @max-sm:before:text-[12px] @max-sm:before:font-bold @max-sm:before:text-text-muted @max-sm:before:content-[attr(data-label)]"
                >
                  <Input text={e.input} />
                </td>
                <td
                  data-label="결과"
                  className="px-3.5 py-2.5 @max-sm:mt-1.5 @max-sm:block @max-sm:p-0 @max-sm:before:mb-0.5 @max-sm:before:block @max-sm:before:text-[12px] @max-sm:before:font-bold @max-sm:before:text-text-muted @max-sm:before:content-[attr(data-label)]"
                >
                  <code className={cx(code, 'break-all whitespace-pre-wrap font-bold text-brand')}>{e.expected}</code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function ExampleTable({ t, showTitle }: { t: ReqTable; showTitle: boolean }) {
  return (
    <div data-testid="req-table" className="flex flex-col gap-1.5">
      {showTitle && <code className={cx(code, 'font-semibold text-text')}>{t.method}</code>}
      {t.prep && (
        <p data-testid="req-prep" className="rounded-lg bg-panel-raised/70 px-3 py-2 text-[13px] leading-5 break-keep text-text-muted">
          <b className="mr-1.5 font-bold text-text">준비</b>
          {t.prep}
        </p>
      )}
      {t.rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-panel-raised/70 text-[12px] font-bold text-text-muted">
                {t.columns.map((c) => (
                  <th key={c} scope="col" className="px-3.5 py-2 font-mono font-semibold whitespace-nowrap">
                    {c}
                  </th>
                ))}
                <th scope="col" className="px-3.5 py-2 font-bold whitespace-nowrap">
                  결과
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {t.rows.map((r, i) => (
                <tr key={i} data-testid="req-example" className="align-top">
                  {r.values.map((v, j) => (
                    <td key={j} className="px-3.5 py-2.5">
                      <code className={cx(code, 'break-words whitespace-pre-wrap text-text')}>{v}</code>
                    </td>
                  ))}
                  <td className="px-3.5 py-2.5">
                    <code className={cx(code, 'break-words whitespace-pre-wrap font-bold text-brand')}>{r.expected}</code>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function SampleLines({ label, lines, strong }: { label: string; lines: string[]; strong?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-[12px] font-bold text-text-muted">{label}</span>
      <div className="min-h-9 overflow-x-auto rounded-lg border border-line bg-panel-sunken px-3 py-2">
        {lines.length === 0 ? (
          <span className="text-[12px] font-semibold text-text-faint">(없음)</span>
        ) : (
          lines.map((l, i) => (
            <code key={i} className={cx(code, 'block min-h-5 whitespace-pre', strong ? 'font-bold text-brand' : 'text-text')}>
              {l}
            </code>
          ))
        )}
      </div>
    </div>
  )
}

function Samples({ samples }: { samples: ReqSample[] }) {
  return (
    <section aria-label="공개 예시" className="flex flex-col gap-2.5">
      {samples.map((s, i) => (
        <article key={i} data-testid="req-sample" className="rounded-xl border border-line bg-panel-raised/50 p-3.5">
          <header className="mb-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h5 className="text-[13px] font-bold text-text">{s.title}</h5>
            {s.source && <span className="font-mono text-[11px] break-all text-text-faint">{s.source}</span>}
          </header>
          <div className="grid grid-cols-1 gap-2.5 @md:grid-cols-2">
            <SampleLines label="입력" lines={s.input} />
            <SampleLines label="출력" lines={s.output} strong />
          </div>
        </article>
      ))}
    </section>
  )
}

const sameMethod = (feature: string, method: string) => {
  const a = methodOf(feature)
  return a === method || (!method.includes('.') && a.split('.').pop() === method) || (!a.includes('.') && method.split('.').pop() === a)
}

/**
 * part: 기본은 한 줄기로 전부 (응시 화면). 'features' 는 만들 기능 카드만, 'examples' 는 예시(공통·준비·함수별 표)만 —
 * 콘솔 검수 개요가 두 칸으로 나눠 보여 줄 때 쓴다.
 */
export function RequirementsView({
  lines,
  className,
  part = 'all',
}: {
  lines: readonly string[] | null | undefined
  className?: string
  part?: 'all' | 'features' | 'examples'
}) {
  const p = useMemo(() => parseRequirements(lines), [lines])
  if (part === 'examples') {
    return (
      <div className={cx('@container flex flex-col gap-3', className)} data-testid="requirements-examples">
        {p.common && (
          <p data-testid="req-common" className="rounded-lg bg-panel-raised/70 px-3 py-2 text-[13px] leading-5 break-keep text-text-muted">
            <b className="mr-1.5 font-bold text-text">예시 공통</b>
            {p.common}
          </p>
        )}
        {p.tables.map((t) => (
          <ExampleTable key={t.method} t={t} showTitle />
        ))}
        {p.samples.length > 0 && <Samples samples={p.samples} />}
        {p.examples.length > 0 && <OldExamples examples={p.examples} />}
      </div>
    )
  }
  if (!hasStructure(p)) {
    return (
      <ol className={cx('flex flex-col gap-2', className)}>
        {p.other.map((r, i) => (
          <li key={i} className="flex gap-2.5 text-[15px] leading-6 break-keep text-text">
            <span className="tnum mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-dim font-mono text-[12px] font-semibold text-brand">
              {i + 1}
            </span>
            {r.replace(/^\s*\d+[.)]\s*/, '')}
          </li>
        ))}
      </ol>
    )
  }
  const used = new Set<ReqTable>()
  const tableFor = (sig: string) => {
    const t = p.tables.find((x) => !used.has(x) && sameMethod(sig, x.method))
    if (t) used.add(t)
    return t
  }
  const attached = p.features.map((f) => (part === 'features' ? undefined : tableFor(f.signature)))
  const loose = part === 'features' ? [] : p.tables.filter((t) => !used.has(t))
  const common = part !== 'features' && p.common && (
    <p data-testid="req-common" className="rounded-lg bg-panel px-3 py-2 text-[13px] leading-5 break-keep text-text-muted">
      <b className="mr-1.5 font-bold text-text">예시 공통</b>
      {p.common}
    </p>
  )
  return (
    <div className={cx('@container flex flex-col gap-4', className)} data-testid="requirements">
      {p.features.length > 0 && (
        <section aria-label="만들 기능" className="flex flex-col gap-2.5">
          <h4 className="text-[13px] font-bold text-text-muted">만들 기능</h4>
          {common}
          {p.features.map((f, i) => (
            <div key={i} className="flex flex-col gap-2.5">
              <article data-testid="req-feature" className="rounded-xl border border-line bg-panel-raised/50 p-3.5">
                <Signature sig={f.signature} />
                {f.summary && <p className="mt-1.5 text-[14px] leading-6 break-keep text-text">{f.summary}</p>}
                {f.params.length > 0 && (
                  <dl className="mt-2.5 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1 border-t border-line pt-2.5">
                    {f.params.map((a, j) => (
                      <div key={j} className="contents">
                        <dt>
                          <code className={cx(code, 'rounded-sm bg-panel px-1.5 py-0.5 font-semibold text-text')}>{a.name}</code>
                        </dt>
                        <dd className="text-[13px] leading-5 break-keep text-text-muted">{a.meaning}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </article>
              {attached[i] && <ExampleTable t={attached[i]} showTitle={false} />}
            </div>
          ))}
        </section>
      )}

      {(loose.length > 0 || (part !== 'features' && p.features.length === 0 && p.common)) && (
        <section aria-label="예시" className="flex flex-col gap-3">
          <h4 className="text-[13px] font-bold text-text-muted">예시</h4>
          {p.features.length === 0 && common}
          {loose.map((t) => (
            <ExampleTable key={t.method} t={t} showTitle />
          ))}
        </section>
      )}

      {part === 'all' && p.examples.length > 0 && <OldExamples examples={p.examples} />}

      {p.other.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {p.other.map((r, i) => (
            <li key={i} className="border-l-2 border-line-strong pl-3 text-[14px] leading-6 break-keep text-text">
              {r}
            </li>
          ))}
        </ul>
      )}

      {/* 출력 비교형 공개 예시는 입력, 출력 형식 설명 뒤에 둔다 (원문 순서) */}
      {part === 'all' && p.samples.length > 0 && (
        <section aria-label="예시" className="flex flex-col gap-2.5">
          <h4 className="text-[13px] font-bold text-text-muted">예시</h4>
          <Samples samples={p.samples} />
        </section>
      )}
    </div>
  )
}
