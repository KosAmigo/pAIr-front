// 응시 화면 밖에서 보이는 산출물 형태(비개발)와 업무 티켓(개발): 리포트, 콘솔 과제 상세, 미리보기 띠. 칸이 없으면 숨는다.
import { expect, test, type Page } from '@playwright/test'
import type { AuthUser } from '../src/auth/auth'
import type { Report } from '../src/api'
import { mockApi, TASKS } from './mock'

const USER: AuthUser = {
  id: 7,
  email: 'user@example.test',
  name: '응시자',
  role: 'USER',
  companyId: null,
  companyName: null,
  emailVerified: true,
  passwordChangeRequired: false,
  nickname: '코딩왕',
  rankingPublic: true,
}
const REPORT: Report = {
  version: 2,
  total: 80,
  max: 100,
  attemptId: '101',
  taskId: 't1',
  taskTitle: '과제',
  taskType: 'biz',
  assistant: 'gpt-5-mini',
  judgeModel: 'claude-sonnet-5-5',
  startedAt: '2026-11-30T03:00:00Z',
  submittedAt: '2026-11-30T03:45:00Z',
  durationSec: 2700,
  chatTurns: 4,
  firstValidMinutes: 20,
  items: [{ key: 'control', name: 'AI 통제력', max: 100, score: 80, checks: [] }] as unknown as Report['items'],
  notes: [],
  tokens: {},
  transcript: [],
}
const TICKET = {
  key: 'PAY-142',
  title: '월 정산 금액이 음수로 나옵니다',
  status: '진행 중',
  priority: '높음',
  requester: '김팀장',
  assignee: '나',
  due: '오늘',
  background: ['배경'],
  acceptance: ['금액이 0 아래로 내려가지 않는다', '쿠폰 두 장을 겹쳐도 같은 규칙이다'],
  links: [],
}
const MAIL = { kind: 'MAIL_REPLY', file: '회신.md', mail: { to: '박민호(운영지원팀)', cc: '', subject: 'Re: 일정 확인' } }
const MAIL_FILE = '받는 사람: 박민호(운영지원팀)\n\n참조: \n\n제목: Re: 일정 확인\n\n## 본문\n안녕하세요 박민호님, 일정을 확인했습니다.\n'

async function reportSetup(page: Page, task: Record<string, unknown>) {
  await mockApi(page, USER)
  await page.route('**/api/credits', (route) => route.fulfill({ json: { balance: 100 } }))
  await page.route(
    (url) => url.pathname === '/api/attempts/101/report',
    (route) => route.fulfill({ json: { status: 'DONE', error: null, report: REPORT } }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts/101/rating',
    (route) => route.fulfill({ json: { status: 'NOT_RATED' } }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts/101',
    (route) =>
      route.fulfill({
        json: { attempt: { id: '101', taskId: 't1', status: 'DONE' }, task, files: ['회신.md'], turns: [], elapsedSeconds: 0 },
      }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts/101/file',
    (route) => route.fulfill({ json: { path: '회신.md', content: MAIL_FILE } }),
  )
}

test('리포트: 회신 메일 산출물을 메일 틀 그대로 보여 준다', async ({ page }) => {
  await reportSetup(page, { id: 't1', type: 'biz', title: '과제', deliverable: MAIL })
  await page.goto('/report/101')
  const card = page.getByTestId('report-task-format')
  await expect(card).toContainText('산출물 형태: 회신 메일')
  await expect(card.getByTestId('mail-to')).toHaveText('박민호(운영지원팀)')
  await expect(card.getByTestId('mail-cc')).toHaveText('없음')
  await expect(card.getByTestId('mail-subject')).toHaveText('Re: 일정 확인')
  await expect(card.getByTestId('report-deliverable-body')).toHaveText('안녕하세요 박민호님, 일정을 확인했습니다.')
})

test('리포트: md 산출물은 제목과 표로 그려지고, 스크립트 태그는 안 그려진다, 원문 보기로 원문도 본다', async ({ page }) => {
  const md =
    '## 본문\n# 결정 메모\n\n| 안 | 비용 |\n| --- | --- |\n| A안 | 100만원 |\n\n- **굵게** 항목\n\n<script>window.__xss = 1</script>\n\n[링크](https://example.com)\n'
  await reportSetup(page, { id: 't1', type: 'biz', title: '과제', deliverable: MAIL })
  await page.route(
    (url) => url.pathname === '/api/attempts/101/file',
    (route) => route.fulfill({ json: { path: '회신.md', content: md } }),
  )
  await page.goto('/report/101')
  const body = page.getByTestId('report-deliverable-body')
  await expect(body.getByRole('heading', { name: '결정 메모' })).toBeVisible()
  await expect(body.getByRole('table')).toBeVisible()
  await expect(body.getByRole('cell', { name: 'A안' })).toBeVisible()
  await expect(body.locator('strong')).toHaveText('굵게')
  await expect(body.locator('script')).toHaveCount(0)
  await expect(body.getByRole('link', { name: '링크' })).toHaveAttribute('rel', 'noopener noreferrer')
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined()
  await expect(body).not.toContainText('| 안 |')
  await page.getByRole('button', { name: '원문 보기' }).click()
  await expect(page.getByTestId('report-deliverable-body-raw')).toContainText('| 안 | 비용 |')
  await page.getByRole('button', { name: '문서로 보기' }).click()
  await expect(body.getByRole('table')).toBeVisible()
})

test('리포트: 개발 티켓은 접이식 카드, 칸이 없으면 카드가 없다', async ({ page }) => {
  await reportSetup(page, { id: 't1', type: 'dev', title: '과제', ticket: TICKET })
  await page.goto('/report/101')
  const ticket = page.getByTestId('ticket-summary')
  await expect(ticket).toContainText('PAY-142')
  await expect(ticket).toContainText('월 정산 금액이 음수로 나옵니다')
  await expect(ticket.getByText('금액이 0 아래로 내려가지 않는다')).toBeHidden()
  await ticket.getByText('PAY-142').click()
  await expect(ticket.getByText('금액이 0 아래로 내려가지 않는다')).toBeVisible()
})

test('리포트: 옛 과제(칸 없음)는 형태 카드를 그리지 않는다', async ({ page }) => {
  await reportSetup(page, { id: 't1', type: 'biz', title: '과제' })
  await page.goto('/report/101')
  await expect(page.getByText('과제').first()).toBeVisible()
  await expect(page.getByTestId('report-task-format')).toHaveCount(0)
})

async function consoleSetup(page: Page, definition: Record<string, unknown>) {
  await mockApi(page)
  await page.route('**/api/console/tasks/D1', (route) =>
    route.fulfill({
      json: {
        summary: TASKS.find((t) => t.id === 'D1'),
        definition: {
          id: 'D1',
          title: 'D1',
          description: ['설명'],
          requirements: [],
          notes: [],
          followUps: [],
          d4Minutes: null,
          requiredHeadings: null,
          openFile: null,
          editableFile: null,
          ...definition,
        },
      },
    }),
  )
  await page.route('**/api/console/tasks/D1/files', (route) => route.fulfill({ json: [] }))
}

test('콘솔 과제 상세: 티켓 키와 제목이 요약에, 개요에 티켓 카드가 보인다', async ({ page }) => {
  await consoleSetup(page, { ticket: TICKET })
  await page.goto('/console/tasks/D1')
  await expect(page.getByTestId('hero-format')).toHaveText('PAY-142 월 정산 금액이 음수로 나옵니다')
  await expect(page.getByTestId('task-format').getByTestId('ticket-summary')).toBeVisible()
})

test('콘솔 과제 상세: 비개발은 형태 이름 배지와 메일 머리, 칸이 없으면 숨는다', async ({ page }) => {
  await consoleSetup(page, { deliverable: MAIL })
  await page.goto('/console/tasks/D1')
  await expect(page.getByTestId('hero-format')).toHaveText('산출물 형태: 회신 메일')
  await expect(page.getByTestId('deliverable-badge')).toContainText('회신 메일')
  await expect(page.getByTestId('mail-subject')).toHaveText('Re: 일정 확인')
})

test('콘솔 과제 상세: 칸이 없는 과제는 형태 표시가 없다', async ({ page }) => {
  await consoleSetup(page, {})
  await page.goto('/console/tasks/D1')
  await expect(page.getByRole('heading', { name: '과제 설명' })).toBeVisible()
  await expect(page.getByTestId('hero-format')).toHaveCount(0)
  await expect(page.getByTestId('task-format')).toHaveCount(0)
})
