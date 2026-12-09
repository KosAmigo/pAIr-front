// 블록 규칙은 백엔드 EditProposals.java 와 같아야 한다.

export type Segment = { kind: 'text'; text: string } | { kind: 'edit'; index: number; path: string }

// 블록은 시작 줄부터 다음 시작 줄 전까지. 그 안의 SEARCH/REPLACE 쌍이 끝나는 곳(뒤따르는 ``` 한 줄이 있으면 그것까지)이 블록 끝이다.
// 새 내용에 ``` 코드블록이 있어도, 끝 펜스가 없어도 읽힌다. 쌍이 하나도 없으면 첫 ``` 줄까지를 깨진 블록으로 센다.
// 경로에 공백이 있어도 된다("의사결정 메모.md"). 줄 끝까지가 경로다.
const START = /```edit[ \t]+path=([^\r\n]+?)[ \t]*\r?\n/g
const HUNK = /<<<<<<< SEARCH\r?\n[\s\S]*?(?:\r?\n)?=======\r?\n[\s\S]*?(?:\r?\n)?>>>>>>> REPLACE/g

export function splitReply(text: string): Segment[] {
  const starts = [...text.matchAll(START)]
  const out: Segment[] = []
  let last = 0
  let i = 0
  starts.forEach((s, k) => {
    const from = (s.index ?? 0) + s[0].length
    const body = text.slice(from, k + 1 < starts.length ? starts[k + 1].index : text.length)
    const hunks = [...body.matchAll(HUNK)]
    let end: number
    if (hunks.length > 0) {
      const lastHunk = hunks[hunks.length - 1]
      end = from + (lastHunk.index ?? 0) + lastHunk[0].length
      end += /^\s*```/.exec(text.slice(end))?.[0].length ?? 0
    } else {
      const close = /\r?\n```/.exec(body)
      if (!close) return // 끝까지 안 닫힌 깨진 블록은 제안으로 세지 않는다 (백엔드와 같은 규칙)
      end = from + close.index + close[0].length
    }
    const at = s.index ?? 0
    if (at > last) out.push({ kind: 'text', text: text.slice(last, at) })
    out.push({ kind: 'edit', index: i++, path: s[1] })
    last = end
  })
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) })
  return out
    .map((s) => (s.kind === 'text' ? { ...s, text: s.text.replace(/^\n+|\n+$/g, '') } : s))
    .filter((s) => s.kind === 'edit' || s.text.length > 0)
}

export type DiffLine = { kind: 'same' | 'del' | 'add'; text: string }

export function lineDiff(before: string, after: string): DiffLine[] {
  const a = before === '' ? [] : before.replace(/\r\n/g, '\n').split('\n')
  const b = after === '' ? [] : after.replace(/\r\n/g, '\n').split('\n')
  const n = a.length
  const m = b.length
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i].trimEnd() === b[j].trimEnd() ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const out: DiffLine[] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i].trimEnd() === b[j].trimEnd()) {
      out.push({ kind: 'same', text: b[j] })
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ kind: 'del', text: a[i++] })
    } else {
      out.push({ kind: 'add', text: b[j++] })
    }
  }
  while (i < n) out.push({ kind: 'del', text: a[i++] })
  while (j < m) out.push({ kind: 'add', text: b[j++] })
  return out
}

export function diffStat(lines: DiffLine[]) {
  return { add: lines.filter((l) => l.kind === 'add').length, del: lines.filter((l) => l.kind === 'del').length }
}
