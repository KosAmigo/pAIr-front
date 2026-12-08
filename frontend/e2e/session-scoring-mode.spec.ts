// 회차 만들기의 채점 방식: 기본은 배치, 즉시를 고르면 IMMEDIATE 로 보낸다.
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './mock'
import type { AuthUser } from '../src/auth/auth'

const manager: AuthUser = {
  id: 2,
  email: 'manager@example.test',
  name: '매니저',
  role: 'MANAGER',
  companyId: 1,
  companyName: '회사',
  emailVerified: true,
  passwordChangeRequired: false,
}
const TASKS = [
  {
    id: 'L1',
    type: 'dev',
    track: 'DEV',
    title: '결제 장애 원인 분석',
    minutes: 60,
    usage: 'LIVE',
    parentId: null,
    status: 'OPEN',
    publishedAt: null,
    updatedAt: null,
  },
]

async function setup(page: Page) {
  await mockApi(page, manager)
  const posted: unknown[] = []
  await page.route(
    (url) => url.pathname === '/api/credits',
    (route) => route.fulfill({ json: { balance: 0 } }),
  )
  await page.route(
    (url) => url.pathname === '/api/console/tasks',
    (route) => route.fulfill({ json: TASKS }),
  )
  await page.route(
    (url) => url.pathname === '/api/console/sessions',
    (route) => {
      if (route.request().method() !== 'POST') return route.fulfill({ json: [] })
      posted.push(route.request().postDataJSON())
      return route.fulfill({ json: { id: 9 } })
    },
  )
  await page.goto('/console/sessions/new')
  await expect(page.getByRole('heading', { name: '회차 만들기' })).toBeVisible()
  await page.getByRole('checkbox', { name: /결제 장애 원인 분석/ }).click()
  await page.getByLabel('회차 이름').fill('채점 방식 시험')
  return posted
}

test('채점 방식은 배치가 기본이고 즉시로 바꿔 만들 수 있다', async ({ page }) => {
  const posted = await setup(page)
  const group = page.getByRole('radiogroup', { name: '채점 방식' })
  await expect(group.getByRole('radio', { name: '배치 (기본)' })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByText('비용 절반, 결과는 최대 10분 늦게')).toBeVisible()

  await group.getByRole('radio', { name: '즉시' }).click()
  await expect(group.getByRole('radio', { name: '즉시' })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByText('결과가 바로 나옴, 비용 정가')).toBeVisible()

  await page.getByRole('button', { name: '회차 만들기' }).click()
  await expect.poll(() => posted.length).toBe(1)
  expect(posted[0]).toMatchObject({ scoringMode: 'IMMEDIATE' })
})

test('고르지 않으면 BATCH 로 보낸다', async ({ page }) => {
  const posted = await setup(page)
  await page.getByRole('button', { name: '회차 만들기' }).click()
  await expect.poll(() => posted.length).toBe(1)
  expect(posted[0]).toMatchObject({ scoringMode: 'BATCH' })
})
