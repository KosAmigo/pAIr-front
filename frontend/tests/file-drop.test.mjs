import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pickDropFile, hasFiles, DROP_MULTI_ERROR, DROP_TYPE_ERROR } from '../src/lib/fileDrop.ts'

const f = (name) => ({ name })

test('빈 목록은 무시한다', () => assert.equal(pickDropFile([]), null))
test('csv·xlsx 하나는 받는다(대소문자 무관)', () => {
  assert.equal(pickDropFile([f('a.csv')]).file.name, 'a.csv')
  assert.equal(pickDropFile([f('A.XLSX')]).file.name, 'A.XLSX')
})
test('다른 확장자는 안내 문구를 돌려준다', () => {
  assert.equal(pickDropFile([f('a.xls')]).error, DROP_TYPE_ERROR)
  assert.equal(pickDropFile([f('a.csv.exe')]).error, DROP_TYPE_ERROR)
})
test('여러 파일은 안내 문구를 돌려준다', () => {
  assert.equal(pickDropFile([f('a.csv'), f('b.csv')]).error, DROP_MULTI_ERROR)
})
test('파일 끌기만 알아본다', () => {
  assert.equal(hasFiles(['text/plain', 'Files']), true)
  assert.equal(hasFiles(['text/plain']), false)
  assert.equal(hasFiles(undefined), false)
})
