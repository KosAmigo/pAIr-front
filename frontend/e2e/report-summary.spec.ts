// 결과 리포트 맨 위 3줄 요약 카드: summary 가 있으면 잘한 점·아쉬운 점·다음에 해 볼 것을 보여 주고, 없으면(예전 리포트) 카드가 없다.
import { expect, test, type Page } from '@playwright/test'
import type { AuthUser } from '../src/auth/auth'
import type { Report } from '../src/api'
import { mockApi } from './mock'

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
  taskId: 'order-deadlock',
  taskTitle: '주문 처리 장애 원인 분석',
  taskType: 'dev',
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

async function setup(page: Page, report: Report) {
  await mockApi(page, USER)
  await page.route('**/api/credits', (route) => route.fulfill({ json: { balance: 100 } }))
  await page.route(
    (url) => url.pathname === '/api/attempts/101/report',
    (route) => route.fulfill({ json: { status: 'DONE', error: null, report } }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts/101/rating',
    (route) => route.fulfill({ json: { status: 'NOT_RATED' } }),
  )
}

test('summary 가 있으면 3줄 요약 카드를 보여 준다', async ({ page }) => {
  await setup(page, {
    ...REPORT,
    summary: {
      strength: '질문마다 목표와 자료를 함께 적었어요.',
      weakness: 'AI 코드를 실행하지 않고 그대로 넣었어요.',
      next: 'AI 답을 실행 결과와 맞춰 본 뒤 제출해 보세요.',
    },
  })
  await page.goto('/report/101')
  const card = page.locator('section').filter({ has: page.getByRole('heading', { name: '3줄 요약' }) })
  await expect(card).toContainText('잘한 점')
  await expect(card).toContainText('질문마다 목표와 자료를 함께 적었어요.')
  await expect(card).toContainText('아쉬운 점')
  await expect(card).toContainText('AI 코드를 실행하지 않고 그대로 넣었어요.')
  await expect(card).toContainText('다음에 해 볼 것')
  await expect(card).toContainText('AI 답을 실행 결과와 맞춰 본 뒤 제출해 보세요.')
})

test('summary 가 없는 예전 리포트는 카드를 보여 주지 않는다', async ({ page }) => {
  await setup(page, REPORT)
  await page.goto('/report/101')
  await expect(page.getByText('주문 처리 장애 원인 분석').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: '3줄 요약' })).toHaveCount(0)
})
