import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createAnswerSaver } from '../src/data/questions.ts'
import { clearAnswerDraft, dropAnswerDraft, loadAnswerDraft, mergeAnswerDraft, putAnswerDraft, sameAnswer } from '../src/lib/answerDraft.ts'

const err = (status) => Object.assign(new Error('x'), { status })

function memoryStore() {
  const m = new Map()
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    size: () => m.size,
  }
}

function make(save, extra = {}) {
  const log = []
  const dirty = new Map()
  const waits = []
  const saver = createAnswerSaver({
    save,
    onState: (id, state) => log.push([id, state]),
    onLocked: () => log.push(['locked']),
    onDirty: (id, a) => dirty.set(id, a),
    onClean: (id) => dirty.delete(id),
    sleep: async (ms) => void waits.push(ms),
    ...extra,
  })
  return { saver, log, dirty, waits }
}

test('failed save retries after 1, 2, 4 seconds and then succeeds', async () => {
  let calls = 0
  const { saver, log, waits } = make(async () => {
    if (++calls < 4) throw err(500)
  })
  saver.choose(1, [3])
  assert.equal(await saver.flush(), 0)
  assert.equal(calls, 4)
  assert.deepEqual(waits, [1000, 2000, 4000])
  assert.equal(log.at(-1)[1], 'saved')
})

test('after three retries it gives up and shows the error state', async () => {
  let calls = 0
  const { saver, log, dirty } = make(async () => {
    calls++
    throw err(503)
  })
  saver.choose(1, [3])
  await saver.flush()
  assert.equal(log.at(-1)[1], 'error')
  assert.ok(calls >= 4)
  assert.deepEqual(dirty.get(1), { choiceIds: [3] })
})

test('409 and 403 are not retried', async () => {
  for (const status of [409, 403]) {
    let calls = 0
    const { saver, waits } = make(async () => {
      calls++
      throw err(status)
    })
    saver.choose(1, [1])
    await saver.flush()
    assert.equal(calls, 1)
    assert.deepEqual(waits, [])
  }
})

test('409 clears the browser copy and locks', async () => {
  const { saver, log, dirty } = make(async () => {
    throw err(409)
  })
  saver.choose(1, [1])
  await saver.flush()
  assert.equal(dirty.size, 0)
  assert.ok(log.some((l) => l[0] === 'locked'))
})

test('flush sends a failed answer again and reports what is still unsaved', async () => {
  let online = false
  const sent = []
  const { saver, dirty } = make(
    async (id, a) => {
      sent.push(a)
      if (!online) throw err(500)
    },
    { retryDelays: [] },
  )
  saver.type(2, 'abc')
  assert.equal(await saver.flush(), 1)
  assert.equal(saver.unsaved(), 1)
  assert.equal(dirty.size, 1)
  online = true
  assert.equal(await saver.flush(), 0)
  assert.equal(saver.unsaved(), 0)
  assert.equal(dirty.size, 0)
  assert.deepEqual(sent, [{ text: 'abc' }, { text: 'abc' }])
})

test('restore sends a browser-copy answer to the server', async () => {
  const sent = []
  const { saver } = make(async (id, a) => sent.push([id, a]))
  saver.restore(5, { text: '42' })
  await saver.flush()
  assert.deepEqual(sent, [[5, { text: '42' }]])
})

test('draft store: put, drop, clear, ignore broken data', () => {
  const store = memoryStore()
  putAnswerDraft(store, 'a1', 1, { text: 'x' })
  putAnswerDraft(store, 'a1', 2, { choiceIds: [4] })
  putAnswerDraft(store, 'a2', 1, { text: 'other attempt' })
  assert.deepEqual(loadAnswerDraft(store, 'a1'), { 1: { text: 'x' }, 2: { choiceIds: [4] } })
  dropAnswerDraft(store, 'a1', 1)
  assert.deepEqual(loadAnswerDraft(store, 'a1'), { 2: { choiceIds: [4] } })
  clearAnswerDraft(store, 'a1')
  assert.deepEqual(loadAnswerDraft(store, 'a1'), {})
  assert.deepEqual(loadAnswerDraft(store, 'a2'), { 1: { text: 'other attempt' } })
  store.setItem('pair.answers.bad', '{not json')
  assert.deepEqual(loadAnswerDraft(store, 'bad'), {})
  store.setItem('pair.answers.mixed', JSON.stringify({ 1: { text: 'ok' }, 2: 'no', 3: { choiceIds: ['x'] } }))
  assert.deepEqual(loadAnswerDraft(store, 'mixed'), { 1: { text: 'ok' } })
})

test('merge: copy wins over a different server value, equal or unknown copies are stale', () => {
  const qs = [
    { id: 1, answer: { text: 'old' } },
    { id: 2, answer: { choiceIds: [1, 2] } },
    { id: 3, answer: null },
  ]
  const draft = { 1: { text: 'new' }, 2: { choiceIds: [2, 1] }, 9: { text: 'gone' } }
  const r = mergeAnswerDraft(qs, draft)
  assert.deepEqual(r.questions[0].answer, { text: 'new' })
  assert.deepEqual(r.questions[1].answer, { choiceIds: [1, 2] })
  assert.equal(r.questions[2].answer, null)
  assert.deepEqual(r.restored, [{ id: 1, answer: { text: 'new' } }])
  assert.deepEqual(r.stale.sort(), [2, 9])
  assert.equal(sameAnswer(null, null), true)
  assert.equal(sameAnswer({ text: 'a' }, null), false)
})
