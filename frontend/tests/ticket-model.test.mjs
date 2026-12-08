// 응시 화면 티켓, 산출물 화면 모델 (data/ticketModel.ts)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  deliverableHead,
  deliverableLabel,
  deliverableOf,
  mailRows,
  parseChecks,
  serializeChecks,
  statusTone,
  ticketMeta,
  ticketOf,
  toggleCheck,
} from '../src/data/ticketModel.ts'

const TICKET = {
  key: 'PAY-142',
  title: '정산 오류 수정',
  status: '진행 중',
  priority: '높음',
  requester: '김팀장',
  assignee: '응시자',
  due: '12-10',
  background: ['b1', 'b2'],
  acceptance: ['a1', 'a2', 'a3'],
  links: ['docs/spec.md'],
}

test('ticket 이 있으면 티켓 모델, 없으면 null', () => {
  assert.equal(ticketOf({ title: 't' }), null)
  assert.equal(ticketOf({ ticket: null }), null)
  const t = ticketOf({ ticket: TICKET })
  assert.equal(t?.key, 'PAY-142')
  assert.deepEqual(t?.acceptance, ['a1', 'a2', 'a3'])
  assert.deepEqual(ticketOf({ settings: { ticket: TICKET } })?.links, ['docs/spec.md'])
})

test('티켓 칸이 덜 와도 깨지지 않는다', () => {
  const t = ticketOf({ ticket: { key: 'X-1', acceptance: 'x' } })
  assert.deepEqual(t?.acceptance, [])
  assert.deepEqual(ticketMeta(t), [])
  assert.equal(ticketOf({ ticket: {} }), null)
})

test('티켓 머리 한 줄은 값이 있는 항목만', () => {
  assert.deepEqual(ticketMeta(ticketOf({ ticket: { ...TICKET, due: '' } })), [
    { label: '요청자', value: '김팀장' },
    { label: '담당', value: '응시자' },
  ])
})

test('상태 배지 색', () => {
  assert.equal(statusTone('진행 중'), 'brand')
  assert.equal(statusTone('검토 요청'), 'caution')
  assert.equal(statusTone('완료'), 'signal')
  assert.equal(statusTone('보류'), 'muted')
})

test('완료 조건 체크 저장과 복원', () => {
  let c = parseChecks(null, 3)
  assert.deepEqual(c, [false, false, false])
  c = toggleCheck(toggleCheck(c, 0), 2)
  assert.equal(serializeChecks(c), '[0,2]')
  assert.deepEqual(parseChecks('[0,2]', 3), [true, false, true])
  assert.deepEqual(parseChecks('[0,9]', 3), [true, false, false])
  assert.deepEqual(parseChecks('깨짐', 2), [false, false])
})

test('산출물 칸이 없으면 null, 형태별 머리 문구', () => {
  assert.equal(deliverableOf({}), null)
  assert.equal(deliverableHead(null), null)
  assert.equal(deliverableLabel(null), null)
  const cases = {
    MAIL_REPLY: '회신 메일',
    DECISION_MEMO: '의사결정 메모',
    ONE_PAGE_REPORT: '1장 보고서',
    CALC_SHEET: '계산표',
    PLAN: '기획안',
  }
  for (const [kind, label] of Object.entries(cases)) {
    const d = deliverableOf({ deliverable: { kind, file: 'a.md', mail: null } })
    assert.equal(deliverableHead(d)?.label, label)
    assert.equal(deliverableLabel(d), label)
    assert.ok(deliverableHead(d)?.hint.length > 0)
    assert.ok(!/·/.test(deliverableHead(d).hint))
  }
  assert.equal(deliverableOf({ deliverable: { kind: '모름', file: 'a.md' } })?.kind, 'PLAN')
})

test('메일 머리는 회신 메일에만, 참조가 비면 없음', () => {
  const d = deliverableOf({ deliverable: { kind: 'MAIL_REPLY', file: 'reply.md', mail: { to: '김팀장', cc: '', subject: 'Re: 일정' } } })
  assert.deepEqual(mailRows(d.mail), [
    { name: 'to', label: '받는 사람', value: '김팀장' },
    { name: 'cc', label: '참조', value: '없음' },
    { name: 'subject', label: '제목', value: 'Re: 일정' },
  ])
  assert.equal(deliverableOf({ deliverable: { kind: 'DECISION_MEMO', file: 'm.md', mail: { to: 'a', cc: '', subject: 's' } } })?.mail, null)
  assert.equal(deliverableOf({ settings: { deliverable: { kind: 'MAIL_REPLY', file: 'r.md', mail: null } } })?.mail, null)
})

test('화면 밖 표시: 형태와 티켓 한 줄, 칸이 없으면 null, 메일 본문 분리', async () => {
  const { taskFormatOf, taskFormatText, mailBodyOf } = await import('../src/data/ticketModel.ts')
  assert.equal(taskFormatOf({}), null)
  assert.equal(taskFormatText({}), null)
  assert.equal(taskFormatText({ ticket: TICKET }), 'PAY-142 정산 오류 수정')
  assert.equal(taskFormatText({ deliverable: { kind: 'MAIL_REPLY', file: 'r.md', mail: null } }), '산출물 형태: 회신 메일')
  assert.equal(taskFormatOf({ ticket: TICKET }).deliverable, null)
  const file = '받는 사람: a@x.com\n\n참조: \n\n제목: Re: 일정\n\n## 본문\n안녕하세요.\n\n일정 확인했습니다.\n'
  assert.equal(mailBodyOf(file), '안녕하세요.\n\n일정 확인했습니다.')
  assert.equal(mailBodyOf('제목: x\n그냥 글'), '그냥 글')
})
