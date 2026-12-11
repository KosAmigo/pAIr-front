// 리포트에 질문하기: reportAsk.enabled 일 때만 칸이 보이고, 응시자는 비용이 보이며, 답과 인용, 근거 없음, 크레딧 부족을 다룬다.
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

type Ask = { enabled: boolean; creditCost: number | null } | undefined

async function setup(page: Page, reportAsk: Ask, askHandler?: (body: { question: string }) => { status?: number; json: unknown }) {
  await mockApi(page, USER)
  await page.route('**/api/credits', (route) => route.fulfill({ json: { balance: 100 } }))
  await page.route(
    (url) => url.pathname === '/api/attempts/101/report',
    (route) => route.fulfill({ json: { status: 'DONE', error: null, report: REPORT, reportAsk } }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts/101/rating',
    (route) => route.fulfill({ json: { status: 'NOT_RATED' } }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts/101/report/ask',
    (route) => route.fulfill(askHandler ? askHandler(route.request().postDataJSON()) : { json: {} }),
  )
}

const panel = (page: Page) => page.locator('section').filter({ has: page.getByRole('heading', { name: '리포트에 질문하기' }) })

test('reportAsk 가 없거나 꺼져 있으면 칸이 없다', async ({ page }) => {
  await setup(page, { enabled: false, creditCost: null })
  await page.goto('/report/101')
  await expect(page.getByText('주문 처리 장애 원인 분석').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: '리포트에 질문하기' })).toHaveCount(0)
})

test('응시자는 비용이 보이고, 답과 인용이 쌓인다', async ({ page }) => {
  await setup(page, { enabled: true, creditCost: 20 }, (body) => ({
    json: {
      status: 'ANSWERED',
      answer: `답: ${body.question}`,
      citations: [{ source: 'scores', quote: '테스트를 실행하지 않았습니다' }],
      creditsCharged: 20,
      balance: 80,
    },
  }))
  await page.goto('/report/101')
  const p = panel(page)
  const send = p.getByRole('button', { name: '질문하기, 20 크레딧 사용' })
  await expect(send).toBeDisabled()
  await p.getByRole('button', { name: 'V3는 왜 0점이에요?' }).click()
  await expect(p.getByLabel('리포트에 할 질문')).toHaveValue('V3는 왜 0점이에요?')
  await expect(p.getByText('12 / 500')).toBeVisible()
  await p.getByLabel('리포트에 할 질문').press('Enter')
  await expect(p.getByText('답: V3는 왜 0점이에요?')).toBeVisible()
  await expect(p.getByText('테스트를 실행하지 않았습니다')).toBeVisible()
  await expect(p.getByText('채점 결과')).toBeVisible()
})

test('콘솔처럼 creditCost 가 null 이면 무료 버튼, 근거 없음 안내', async ({ page }) => {
  await setup(page, { enabled: true, creditCost: null }, () => ({
    json: { status: 'NO_EVIDENCE', answer: '', citations: [], creditsCharged: 0, balance: null },
  }))
  await page.goto('/report/101')
  const p = panel(page)
  await p.getByLabel('리포트에 할 질문').fill('점심 뭐 먹었어요?')
  await expect(p.getByTestId('credit-cost')).toHaveCount(0)
  await p.getByRole('button', { name: '질문하기', exact: true }).click()
  await expect(p.getByText('리포트에 근거가 없습니다')).toBeVisible()
})

test('크레딧이 부족하면 충전 링크를 보인다', async ({ page }) => {
  await setup(page, { enabled: true, creditCost: 20 }, () => ({
    status: 402,
    json: { message: '크레딧이 부족합니다. 필요: 20, 잔액: 5', code: 'INSUFFICIENT_CREDIT' },
  }))
  await page.goto('/report/101')
  const p = panel(page)
  await p.getByLabel('리포트에 할 질문').fill('왜 감점됐나요?')
  await p.getByRole('button', { name: /질문하기/ }).click()
  await expect(p.getByText('크레딧이 부족합니다. 필요: 20, 잔액: 5')).toBeVisible()
  await expect(p.getByRole('link', { name: '충전하러 가기' })).toHaveAttribute('href', '/credits')
})

test('질문 요청이 404 이면 칸을 숨긴다', async ({ page }) => {
  await setup(page, { enabled: true, creditCost: 20 }, () => ({ status: 404, json: { message: '꺼짐', code: 'NOT_FOUND' } }))
  await page.goto('/report/101')
  const p = panel(page)
  await p.getByLabel('리포트에 할 질문').fill('왜 감점됐나요?')
  await p.getByRole('button', { name: /질문하기/ }).click()
  await expect(page.getByRole('heading', { name: '리포트에 질문하기' })).toHaveCount(0)
})
