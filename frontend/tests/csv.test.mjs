import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseCsv } from '../src/lib/csv.ts'

test('기본 칸 나누기와 마지막 줄 줄바꿈 없음', () =>
  assert.deepEqual(parseCsv('a,b\n1,2'), [
    ['a', 'b'],
    ['1', '2'],
  ]))
test('따옴표 안의 쉼표·줄바꿈·"" 는 한 칸', () =>
  assert.deepEqual(parseCsv('"서울, 강남","a\nb","say ""hi"""\r\nx,y,z\r\n'), [
    ['서울, 강남', 'a\nb', 'say "hi"'],
    ['x', 'y', 'z'],
  ]))
test('빈 칸과 BOM', () => assert.deepEqual(parseCsv('﻿a,,c\n'), [['a', '', 'c']]))
test('빈 글', () => assert.deepEqual(parseCsv(''), []))
