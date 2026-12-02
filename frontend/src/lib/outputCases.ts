/**
 * 출력 비교형 실행 결과를 화면용 구조로 바꾼다. 서버(OutputCases)가 사례마다 아래 줄을 내보낸다.
 *   ── 이름: 일치 | 불일치 | 확인용 (이유)
 *   [입력] / [기대 출력] / [실제 출력] / [표준 오류]  + 본문 줄들
 */
export type OutputBlock = { title: string; lines: string[] }
export type OutputCase = { name: string; verdict: '일치' | '불일치' | '확인용'; reason: string | null; blocks: OutputBlock[] }
export type OutputRun = { head: string[]; cases: OutputCase[]; tail: string[] }

const HEADER = /^── (.+): (일치|불일치|확인용)(?: \((.*)\))?$/
const BLOCK = /^\[(입력|기대 출력|실제 출력|표준 오류)\]$/
// 사례가 끝난 뒤 서버가 덧붙이는 안내(시간 초과 등)
const TAIL = /^\[(TIMEOUT|ERROR)\]/

export function parseOutputRun(lines: string[]): OutputRun {
  const run: OutputRun = { head: [], cases: [], tail: [] }
  let current: OutputCase | null = null
  let block: OutputBlock | null = null
  let inTail = false
  for (const line of lines) {
    const h = HEADER.exec(line)
    if (inTail || (!current && !h)) {
      ;(inTail ? run.tail : run.head).push(line)
    } else if (TAIL.test(line)) {
      inTail = true
      run.tail.push(line)
    } else if (h) {
      current = { name: h[1], verdict: h[2] as OutputCase['verdict'], reason: h[3] ?? null, blocks: [] }
      block = null
      run.cases.push(current)
    } else if (current) {
      const b = BLOCK.exec(line)
      if (b) {
        block = { title: b[1], lines: [] }
        current.blocks.push(block)
      } else block?.lines.push(line)
    }
  }
  return run
}

/** 서버 비교 규칙과 같다: 줄 끝 공백과 끝의 빈 줄은 무시한다 */
const normalize = (lines: string[]) => {
  const out = lines.map((l) => l.replace(/\s+$/, ''))
  while (out.length > 0 && out[out.length - 1] === '') out.pop()
  return out
}

// 서버가 40줄을 넘는 출력을 자를 때 붙이는 줄
const isCut = (l: string | undefined) => l?.startsWith('… (') ?? false

/** 같은 위치의 줄끼리 비교해 다른 줄 번호(0부터)를 돌려준다. 잘린 출력의 뒷부분은 비교하지 않는다 */
export function differingLines(expected: string[], actual: string[]): { expected: Set<number>; actual: Set<number> } {
  const e = normalize(expected)
  const a = normalize(actual)
  const result = { expected: new Set<number>(), actual: new Set<number>() }
  const cut = isCut(e[e.length - 1]) || isCut(a[a.length - 1])
  const size = cut ? Math.min(e.length, a.length) - 1 : Math.max(e.length, a.length)
  for (let i = 0; i < size; i++) {
    if (e[i] === a[i]) continue
    if (i < e.length) result.expected.add(i)
    if (i < a.length) result.actual.add(i)
  }
  return result
}
