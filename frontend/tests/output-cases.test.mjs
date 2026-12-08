import assert from 'node:assert/strict'
import { test } from 'node:test'
import { differingLines, parseOutputRun } from '../src/lib/outputCases.ts'

const lines = [
  '$ javac',
  '── sample_1: 불일치',
  '[입력]',
  '2 3',
  '[기대 출력]',
  '5',
  '6',
  '[실제 출력]',
  '-1',
  '6',
  '── sample_2: 불일치 (실행 오류, 종료 코드 1)',
  '[입력]',
  '10 20',
  '[기대 출력]',
  '30',
  '[실제 출력]',
  '[표준 오류]',
  'Traceback',
  'ValueError: boom',
  '',
  '── my_1: 확인용',
  '[입력]',
  '7 8',
  '[실제 출력]',
  '15',
  '[TIMEOUT] 실행 제한 시간',
]

test('서버 줄을 사례와 블록으로 나눈다', () => {
  const run = parseOutputRun(lines)
  assert.deepEqual(run.head, ['$ javac'])
  assert.deepEqual(
    run.cases.map((c) => [c.name, c.verdict, c.reason]),
    [
      ['sample_1', '불일치', null],
      ['sample_2', '불일치', '실행 오류, 종료 코드 1'],
      ['my_1', '확인용', null],
    ],
  )
  assert.deepEqual(
    run.cases[0].blocks.map((b) => b.title),
    ['입력', '기대 출력', '실제 출력'],
  )
  assert.deepEqual(run.cases[1].blocks.find((b) => b.title === '표준 오류').lines, ['Traceback', 'ValueError: boom', ''])
  assert.deepEqual(run.cases[1].blocks.find((b) => b.title === '실제 출력').lines, [])
  assert.deepEqual(run.tail, ['[TIMEOUT] 실행 제한 시간'])
})

test('사례가 없으면 그대로 head 에 둔다(컴파일 실패 등)', () => {
  const run = parseOutputRun(['$ javac', 'src/A.java:1: error', '[ERROR] 컴파일에 실패했습니다.'])
  assert.equal(run.cases.length, 0)
  assert.equal(run.head.length, 3)
})

test('같은 위치에서 다른 줄만 고른다(줄 끝 공백·끝의 빈 줄은 무시)', () => {
  const d = differingLines(['5', '6'], ['-1', '6'])
  assert.deepEqual([...d.expected], [0])
  assert.deepEqual([...d.actual], [0])
  assert.equal(differingLines(['a  ', 'b', ''], ['a', 'b']).actual.size, 0)
})

test('줄 수가 다르면 남는 쪽 줄이 다른 줄이다', () => {
  const d = differingLines(['1', '2'], ['1', '2', '3'])
  assert.deepEqual([...d.expected], [])
  assert.deepEqual([...d.actual], [2])
})

test('서버가 40줄에서 자른 출력은 뒷부분을 비교하지 않는다', () => {
  const d = differingLines(['a', 'b', '… (5줄 생략)'], ['a', 'b', 'c', 'd'])
  assert.equal(d.expected.size + d.actual.size, 0)
})
