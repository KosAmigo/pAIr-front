// 리포트 응답 최상위 questions 가 있으면 문항 점수 카드를 그리고, 없으면 그리지 않는다.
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
  taskId: 'biz-report',
  taskTitle: '분기 보고서 정리',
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

const QUESTIONS = {
  score: 5,
  max: 8,
  items: [
    {
      seq: 1,
      type: 'SINGLE',
      content: '이번 분기 전환율 목표 달성 여부는?',
      points: 5,
      score: 5,
      yourAnswer: '달성',
      correctAnswer: '달성',
      correct: true,
    },
    {
      seq: 2,
      type: 'SHORT',
      content: '이번 분기 신규 고객 전환율은 몇 %입니까?',
      points: 3,
      score: 0,
      yourAnswer: '37',
      correctAnswer: '60',
      correct: false,
    },
  ],
}

async function setup(page: Page, body: Record<string, unknown>) {
  await mockApi(page, USER)
  await page.route('**/api/credits', (route) => route.fulfill({ json: { balance: 100 } }))
  await page.route(
    (url) => url.pathname === '/api/attempts/101/report',
    (route) => route.fulfill({ json: { status: 'DONE', error: null, report: REPORT, ...body } }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts/101/rating',
    (route) => route.fulfill({ json: { status: 'NOT_RATED' } }),
  )
}

test('응답 최상위 questions 가 있으면 문항 점수 카드를 보여 준다', async ({ page }) => {
  await setup(page, { questions: QUESTIONS })
  await page.goto('/report/101')
  await expect(page.getByRole('heading', { name: '문항 점수' })).toBeVisible()
  await expect(page.getByText('문항 5/8점')).toBeVisible()
  await expect(page.getByText('이번 분기 신규 고객 전환율은 몇 %입니까?')).toBeVisible()
})

test('questions 가 없으면 문항 점수 카드를 보여 주지 않는다', async ({ page }) => {
  await setup(page, {})
  await page.goto('/report/101')
  await expect(page.getByText('분기 보고서 정리').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: '문항 점수' })).toHaveCount(0)
})
