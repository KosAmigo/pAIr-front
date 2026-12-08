// 과제 요구사항(문자열 목록)을 '만들 기능 + 매개변수 + 예시'로 읽어 낸다 (DESIGN.md §6.16 요구사항 표시).
// 생성기가 쓰는 줄 모양(DB는 그대로 문자열 목록):
//   만들 기능: `Class.method(Type name, …): Return` — 무엇을 돌려주는지 한 문장
//   - 매개변수이름: 뜻(짧은 명사구)          ← 바로 아래 여러 줄
//   input → expected                         ← 예시 (값 그대로)
// 예전 과제는 예시 줄만 있다. 백틱이 없거나 '—' 대신 '-' 인 변형도 받는다. 읽지 못한 줄은 other 로 남겨 글로 보인다.
// 새 줄 모양(함수별 매개변수|결과 표, 한 줄 JSON):
//   예시 공통: 모든 시각은 한국 시간(+09:00)                        ← 과제당 0~1줄, 예시 영역 맨 위 안내
//   예시 준비: {"method":"A.f","text":"등록된 이용권: …"}            ← 함수별 0~1줄, 그 표 위에 한 번
//   예시: {"method":"A.f","args":[["visitDate","2026-06-10"]],"expected":"[\"POOL-A\"]"}
// JSON 을 읽지 못한 줄은 other 로 남겨 글로 보인다. 원문 값·순서는 바꾸지 않는다.
// 출력 비교형 개발 과제(입력 파일 명령 → 출력 비교)의 공개 예시:
//   공개 예시 1 (cases/sample_1.in, cases/sample_1.out)
//   - 입력: `ADD 노트 12000 5` / `FEE`        ← ' / ' 로 나뉜 값이 한 줄씩, 백틱은 뗀다
//   - 출력: `0` / `true`
// 입력, 출력 줄이 하나도 없는 머리줄은 other 로 남긴다.

export type ReqParam = { name: string; meaning: string }
export type ReqFeature = { signature: string; summary: string; params: ReqParam[] }
export type ReqExample = { input: string; expected: string }
export type ReqTableRow = { values: string[]; expected: string }
export type ReqTable = { method: string; prep: string | null; columns: string[]; rows: ReqTableRow[] }
export type ReqSample = { title: string; source: string | null; input: string[]; output: string[] }
export type ParsedRequirements = {
  features: ReqFeature[]
  examples: ReqExample[]
  other: string[]
  common: string | null
  tables: ReqTable[]
  samples: ReqSample[]
}

const FEATURE = /^만들\s*기능\s*[:：]\s*(.+)$/s
const NEW_EX = /^예시(\s*(공통|준비))?\s*[:：]\s*(.*)$/s
const PARAM = /^[-•*·]\s*`?([^`:：\s][^`:：]*?)`?\s*[:：]\s*(.+)$/
const SAMPLE = /^(공개\s*예시\s*\d+)\s*(?:[(（]([^)）]*)[)）])?\s*[:：]?$/
const SAMPLE_IO = /^(?:[-•*]\s*)?(입력|출력)\s*[:：]\s*(.*)$/

/** '`A` / `B`' → ['A', 'B']. 백틱 묶음만 있으면 백틱 안의 ' / ' 는 값으로 둔다 */
export function splitSampleValues(text: string): string[] {
  const s = text.trim()
  if (!s) return []
  if (/^`[^`]*`(?:\s*\/\s*`[^`]*`)*$/.test(s)) return [...s.matchAll(/`([^`]*)`/g)].map((m) => m[1])
  return s.split(/\s+\/\s+/).map((v) => v.trim().replace(/^`(.*)`$/s, '$1'))
}

function splitFeature(rest: string): { signature: string; summary: string } {
  const r = rest.trim()
  const m = /^`([^`]+)`\s*(.*)$/s.exec(r)
  if (m) return { signature: m[1].trim(), summary: m[2].replace(/^[—–\-:：]\s*/, '').trim() }
  // 백틱이 없으면 첫 구분자(' — ', ' - ') 앞이 시그니처. 시그니처 안에 괄호가 있으면 괄호가 닫힌 뒤의 구분자만 본다
  let depth = 0
  for (let i = 0; i < r.length; i++) {
    const c = r[i]
    if (c === '(' || c === '[' || c === '<') depth++
    else if (c === ')' || c === ']' || c === '>') depth = Math.max(0, depth - 1)
    else if (depth === 0) {
      const tail = r.slice(i)
      const s = /^\s+[—–-]\s+|^\s*—\s*/.exec(tail)
      if (s && i > 0) return { signature: r.slice(0, i).trim(), summary: r.slice(i + s[0].length).trim() }
    }
  }
  return { signature: r.replace(/^`|`$/g, ''), summary: '' }
}

function splitExample(item: string): ReqExample | null {
  const i = item.indexOf(' → ') >= 0 ? item.indexOf(' → ') : item.indexOf('→')
  if (i < 0) return null
  const len = item.startsWith(' → ', i) ? 3 : 1
  const input = item.slice(0, i).trim()
  const expected = item.slice(i + len).trim()
  return input && expected ? { input, expected } : null
}

export function methodOf(sig: string): string {
  const m = /([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*\(/.exec(sig)
  return m ? m[1] : ''
}

function addNewExample(
  out: ParsedRequirements,
  kind: string | undefined,
  body: string,
  acc: Map<string, { prep: string[]; rows: { args: [string, string][]; expected: string }[] }>,
): boolean {
  const text = body.trim()
  if (kind === '공통') {
    if (!text) return false
    out.common = out.common ? `${out.common} · ${text}` : text
    return true
  }
  let j: unknown
  try {
    j = JSON.parse(text)
  } catch {
    return false
  }
  if (!j || typeof j !== 'object') return false
  const o = j as Record<string, unknown>
  if (typeof o.method !== 'string' || !o.method.trim()) return false
  const method = o.method.trim()
  const g = acc.get(method) ?? { prep: [], rows: [] }
  if (kind === '준비') {
    if (typeof o.text !== 'string' || !o.text.trim()) return false
    g.prep.push(o.text.trim())
  } else {
    if (typeof o.expected !== 'string' && typeof o.expected !== 'number' && typeof o.expected !== 'boolean') return false
    const args: [string, string][] = []
    if (o.args !== undefined) {
      if (!Array.isArray(o.args)) return false
      for (const a of o.args) {
        if (!Array.isArray(a) || a.length !== 2 || typeof a[0] !== 'string') return false
        args.push([a[0], String(a[1])])
      }
    }
    g.rows.push({ args, expected: String(o.expected) })
  }
  acc.set(method, g)
  return true
}

function buildTables(acc: Map<string, { prep: string[]; rows: { args: [string, string][]; expected: string }[] }>): ReqTable[] {
  return [...acc].map(([method, g]) => {
    const columns: string[] = []
    for (const r of g.rows) for (const [n] of r.args) if (!columns.includes(n)) columns.push(n)
    return {
      method,
      prep: g.prep.length ? g.prep.join(' · ') : null,
      columns,
      rows: g.rows.map((r) => ({ values: columns.map((c) => r.args.find(([n]) => n === c)?.[1] ?? ''), expected: r.expected })),
    }
  })
}

export function parseRequirements(lines: readonly string[] | null | undefined): ParsedRequirements {
  const out: ParsedRequirements = { features: [], examples: [], other: [], common: null, tables: [], samples: [] }
  const acc = new Map<string, { prep: string[]; rows: { args: [string, string][]; expected: string }[] }>()
  const headers = new Map<ReqSample, string>()
  let cur: ReqFeature | null = null
  let sample: ReqSample | null = null
  for (const raw of lines ?? []) {
    const item = (raw ?? '').trim()
    if (!item) continue
    // 예시: '→' 가 있는 항목은 줄바꿈이 들어 있어도 한 항목이다 (기능 줄이 아닐 때)
    const ex = !FEATURE.test(item) && !NEW_EX.test(item) && !SAMPLE.test(item.split(/\r?\n/)[0].trim()) ? splitExample(item) : null
    if (ex) {
      out.examples.push(ex)
      cur = null
      sample = null
      continue
    }
    // 한 항목 안에 줄바꿈이 있으면 줄마다 본다 (기능 + 매개변수가 한 항목으로 올 수 있다)
    for (const line of item
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)) {
      const sh = SAMPLE.exec(line)
      if (sh) {
        sample = { title: sh[1].replace(/\s+/g, ' '), source: sh[2]?.trim() || null, input: [], output: [] }
        headers.set(sample, line)
        out.samples.push(sample)
        cur = null
        continue
      }
      const io = sample ? SAMPLE_IO.exec(line) : null
      if (sample && io) {
        sample[io[1] === '입력' ? 'input' : 'output'].push(...splitSampleValues(io[2]))
        continue
      }
      sample = null
      const f = FEATURE.exec(line)
      if (f) {
        cur = { ...splitFeature(f[1]), params: [] }
        out.features.push(cur)
        continue
      }
      const p = cur ? PARAM.exec(line) : null
      if (cur && p) {
        cur.params.push({ name: p[1].trim(), meaning: p[2].trim() })
        continue
      }
      const ne = NEW_EX.exec(line)
      if (ne && addNewExample(out, ne[2], ne[3], acc)) {
        cur = null
        continue
      }
      const e = ne ? null : splitExample(line)
      if (e) {
        out.examples.push(e)
        cur = null
        continue
      }
      cur = null
      out.other.push(line)
    }
  }
  out.tables = buildTables(acc)
  for (const s of out.samples) if (s.input.length === 0 && s.output.length === 0) out.other.push(headers.get(s) ?? s.title)
  out.samples = out.samples.filter((s) => s.input.length > 0 || s.output.length > 0)
  return out
}

export const hasStructure = (p: ParsedRequirements): boolean =>
  p.features.length > 0 || p.examples.length > 0 || p.tables.length > 0 || p.samples.length > 0 || p.common !== null

export type CallPart = { kind: 'call' | 'text'; text: string }

const GLUE = /^[\s,을를은는이가와과에서]*(?:호출(?:한|하고|하면|해서)?|실행(?:한|하고)?|한)?\s*(?:뒤에?|후에?|다음에?|이후에?|하고)?[\s,]*$/

export function splitCalls(input: string): CallPart[] {
  const s = input.trim()
  const parts: CallPart[] = []
  const callRe = /[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*\(/g
  let last = 0
  let found = false
  let m: RegExpExecArray | null
  while ((m = callRe.exec(s)) !== null) {
    if (m.index < last) continue
    let depth = 0
    let quote: string | null = null
    let end = -1
    for (let i = m.index + m[0].length - 1; i < s.length; i++) {
      const c = s[i]
      if (quote) {
        if (c === '\\') i++
        else if (c === quote) quote = null
      } else if (c === '"' || c === "'") quote = c
      else if (c === '(') depth++
      else if (c === ')') {
        depth--
        if (depth === 0) {
          end = i + 1
          break
        }
      }
    }
    if (end < 0) return [{ kind: 'text', text: s }]
    const between = s.slice(last, m.index).trim()
    if (between && !GLUE.test(between)) parts.push({ kind: 'text', text: between })
    parts.push({ kind: 'call', text: s.slice(m.index, end) })
    found = true
    last = end
    callRe.lastIndex = end
  }
  if (!found) return [{ kind: 'text', text: s }]
  const tail = s.slice(last).trim()
  if (tail && !GLUE.test(tail)) parts.push({ kind: 'text', text: tail })
  return parts
}

export function splitSignature(sig: string): { before: string; name: string; after: string } {
  const m = /([A-Za-z_$][\w$]*)\s*\(/.exec(sig)
  if (!m) return { before: sig, name: '', after: '' }
  return { before: sig.slice(0, m.index), name: m[1], after: sig.slice(m.index + m[1].length) }
}
