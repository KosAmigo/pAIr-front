import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resumeOf } from '../src/lib/taskLanguages.ts'

const task = {
  id: 'cart',
  variants: [
    { id: 'cart', language: 'java' },
    { id: 'cart-python', language: 'python' },
  ],
}

test('언어판으로 시작한 응시도 기준 과제에서 이어 푼다', () => {
  assert.equal(resumeOf(new Map([['cart-python', '7']]), task), '7')
  assert.equal(resumeOf(new Map([['other', '9']]), task), undefined)
  assert.equal(resumeOf(new Map([['solo', '3']]), { id: 'solo' }), '3')
})
