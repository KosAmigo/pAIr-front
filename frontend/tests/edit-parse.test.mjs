import assert from 'node:assert/strict'
import { test } from 'node:test'
import { splitReply } from '../src/lib/edits.ts'

const hunk = (s, r) => `<<<<<<< SEARCH\n${s}\n=======\n${r}\n>>>>>>> REPLACE`
const edits = (segs) => segs.filter((s) => s.kind === 'edit')

test('정상 블록 하나와 앞뒤 설명', () => {
  const segs = splitReply(`앞\n\n\`\`\`edit path=a.md\n${hunk('x', 'y')}\n\`\`\`\n\n뒤`)
  assert.deepEqual(
    segs.map((s) => s.kind),
    ['text', 'edit', 'text'],
  )
  assert.equal(segs[1].path, 'a.md')
})
test('새 내용 안에 코드블록이 있어도 한 블록이고 뒤 글이 남는다', () => {
  const segs = splitReply(`\`\`\`edit path=a.md\n${hunk('x', '```\n코드\n```')}\n\`\`\`\n끝`)
  assert.equal(edits(segs).length, 1)
  assert.equal(segs.at(-1).text, '끝')
})
test('끝 펜스가 없어도 읽힌다', () => {
  const segs = splitReply(`설명\n\`\`\`edit path=a.md\n${hunk('x', 'y')}\n`)
  assert.deepEqual(
    segs.map((s) => s.kind),
    ['text', 'edit'],
  )
})
test('쌍이 여러 개인 블록은 하나, 블록 둘은 번호 0,1', () => {
  const two = `\`\`\`edit path=a.md\n${hunk('a', 'b')}\n${hunk('c', 'd')}\n\`\`\`\n\`\`\`edit path=b.md\n${hunk('e', 'f')}\n\`\`\``
  assert.deepEqual(
    edits(splitReply(two)).map((s) => s.index),
    [0, 1],
  )
})
test('펜스 없는 블록은 제안이 아니라 글로 남는다', () => {
  assert.deepEqual(
    splitReply(hunk('x', 'y')).map((s) => s.kind),
    ['text'],
  )
})

test('경로에 공백이 있어도 읽는다', () => {
  const segs = splitReply(`표를 맞췄습니다.\n\n\`\`\`edit path=의사결정 메모.md\n${hunk('a', 'b')}\n\`\`\``)
  assert.equal(edits(segs)[0].path, '의사결정 메모.md')
})
