import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withRetry } from '../src/lib/saveRetry.ts'
import { clearDraft, loadDraft, saveDraft } from '../src/lib/draftStore.ts'

const noSleep = () => Promise.resolve()
const fail = (status) => Object.assign(new Error('x'), { status })

test('연결 실패는 1·2·4초 간격으로 다시 시도하고 성공하면 멈춘다', async () => {
  const waits = []
  let calls = 0
  const r = await withRetry(
    async () => {
      if (++calls < 3) throw fail(undefined)
      return 'ok'
    },
    [1000, 2000, 4000],
    async (ms) => {
      waits.push(ms)
    },
  )
  assert.equal(r, 'ok')
  assert.deepEqual(waits, [1000, 2000])
})

test('계속 실패하면 3번 다시 시도한 뒤 오류를 던진다', async () => {
  let calls = 0
  await assert.rejects(
    withRetry(
      async () => {
        calls++
        throw fail(503)
      },
      [1000, 2000, 4000],
      noSleep,
    ),
  )
  assert.equal(calls, 4)
})

test('400·403 같은 거절은 다시 시도하지 않는다', async () => {
  let calls = 0
  await assert.rejects(
    withRetry(
      async () => {
        calls++
        throw fail(400)
      },
      [1000],
      noSleep,
    ),
  )
  assert.equal(calls, 1)
})

function fakeStorage() {
  const m = new Map()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }
}

test('보관한 파일은 다시 읽히고, 비우면 지워진다', () => {
  const s = fakeStorage()
  saveDraft(s, '7', { 'src/Main.java': 'class Main {}' })
  assert.deepEqual(loadDraft(s, '7'), { 'src/Main.java': 'class Main {}' })
  assert.deepEqual(loadDraft(s, '8'), {})
  clearDraft(s, '7')
  assert.deepEqual(loadDraft(s, '7'), {})
})

test('깨진 값이나 용량 초과는 오류 없이 빈 값·건너뜀으로 처리한다', () => {
  const s = fakeStorage()
  s.setItem('pair.draft.1', '{깨짐')
  assert.deepEqual(loadDraft(s, '1'), {})
  const full = {
    ...s,
    setItem: () => {
      throw new Error('QuotaExceededError')
    },
  }
  assert.doesNotThrow(() => saveDraft(full, '1', { a: 'b' }))
})
