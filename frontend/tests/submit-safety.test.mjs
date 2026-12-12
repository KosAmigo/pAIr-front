import assert from 'node:assert/strict'
import test from 'node:test'
import { mismatchNotice, stageFromStatus, submitBlockReason } from '../src/lib/attemptStage.ts'
import { clearFollowUpDraft, followUpAnswersFor, loadFollowUpDraft, saveFollowUpDraft } from '../src/lib/followUpDraft.ts'

function memoryStore() {
  const m = new Map()
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  }
}

test('서버 상태에서 화면 단계를 정한다', () => {
  assert.deepEqual(stageFromStatus('SOLVING'), { kind: 'stage', stage: 'solve' })
  assert.deepEqual(stageFromStatus('FOLLOWUP'), { kind: 'stage', stage: 'followup' })
  assert.deepEqual(stageFromStatus('SCORING'), { kind: 'done' })
  assert.equal(stageFromStatus('???'), null)
})

test('화면과 서버 단계가 다르면 안내를, 같으면 안내 없음', () => {
  assert.match(mismatchNotice('followup', stageFromStatus('SOLVING')), /다시 제출/)
  assert.match(mismatchNotice('solve', stageFromStatus('FOLLOWUP')), /후속 질문/)
  assert.equal(mismatchNotice('solve', stageFromStatus('SOLVING')), null)
  assert.equal(mismatchNotice('solve', stageFromStatus('DONE')), null)
  assert.equal(mismatchNotice('solve', null), null)
})

test('실행이나 AI 답변 중에는 제출을 막는다', () => {
  const idle = { running: false, chatBusy: false, editBusy: false, busy: false }
  assert.equal(submitBlockReason(idle), null)
  assert.ok(submitBlockReason({ ...idle, running: true }))
  assert.ok(submitBlockReason({ ...idle, chatBusy: true }))
  assert.ok(submitBlockReason({ ...idle, editBusy: true }))
  assert.ok(submitBlockReason({ ...idle, busy: true }))
})

test('후속 질문 답 보관과 복원', () => {
  const s = memoryStore()
  assert.equal(loadFollowUpDraft(s, 'a1'), null)
  saveFollowUpDraft(s, 'a1', ['첫 답', '', ''])
  assert.deepEqual(loadFollowUpDraft(s, 'a1'), ['첫 답', '', ''])
  assert.equal(loadFollowUpDraft(s, 'a2'), null)
  saveFollowUpDraft(s, 'a1', ['', ' ', ''])
  assert.equal(loadFollowUpDraft(s, 'a1'), null)
  saveFollowUpDraft(s, 'a1', ['x'])
  clearFollowUpDraft(s, 'a1')
  assert.equal(loadFollowUpDraft(s, 'a1'), null)
})

test('보관본은 질문 개수가 같을 때만 쓴다', () => {
  assert.deepEqual(followUpAnswersFor(['a', 'b', 'c'], 3), ['a', 'b', 'c'])
  assert.deepEqual(followUpAnswersFor(['a'], 3), ['', '', ''])
  assert.deepEqual(followUpAnswersFor(null, 2), ['', ''])
})
