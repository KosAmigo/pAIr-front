// 개인 대시보드: 과제를 고르지 않아도 내 모든 응시의 평균이 바로 보인다(응시 0개, 1개, 여러 개, 오류).
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './mock'

const USER = {
  id: 7,
  email: 'user@example.test',
  name: '응시자',
  role: 'USER' as const,
  companyId: null,
  companyName: null,
  emailVerified: true,
}

const SCORES = { usage: 10, control: 7.5, decomposition: 5, delegation: 5, delivery: 15, potential: 7.5 }
const row = (id: string, taskId: string, title: string, day: number, total: number | null, extra: Record<string, unknown> = {}) => ({
  id,
  taskId,
  taskTitle: title,
  taskType: 'dev',
  startedAt: `2026-12-${String(day).padStart(2, '0')}T10:00:00`,
  status: 'DONE',
  total,
  ...(total != null ? SCORES : {}),
  ...extra,
})

const MANY = [
  row('a1', 'order-deadlock', '주문 처리 장애 원인 분석', 1, 40, { usage: 20, delivery: 6 }),
  row('a2', 'order-deadlock-py', '주문 처리 장애 원인 분석', 2, 60, { language: 'python', usage: 10, delivery: 12 }),
  row('a3', 'coupon-calc', '쿠폰 할인 중복 계산 오류', 3, 80),
  row('a4', 'coupon-calc', '쿠폰 할인 중복 계산 오류', 4, null, { status: 'SCORING' }),
  row('a5', 'coupon-calc', '풀던 중인 응시', 5, null, { status: 'SOLVING' }),
]

async function setup(page: Page, attempts: unknown[] | 'error') {
  await mockApi(page, USER)
  await page.route(
    (url) => url.pathname === '/api/credits',
    (route) => route.fulfill({ json: { balance: 100 } }),
  )
  await page.route(
    (url) => url.pathname === '/api/recommendations/tasks',
    (route) => route.fulfill({ json: [] }),
  )
  await page.route(
    (url) => url.pathname === '/api/rankings',
    (route) => route.fulfill({ status: 500, json: { message: 'x' } }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts',
    (route) => (attempts === 'error' ? route.fulfill({ status: 500, json: { message: '서버 오류' } }) : route.fulfill({ json: attempts })),
  )
}

test('응시가 없으면 안내와 과제 보러 가기를 보여 준다', async ({ page }) => {
  await setup(page, [])
  await page.goto('/dashboard')
  await expect(page.getByText('아직 응시한 과제가 없어요')).toBeVisible()
  await expect(page.getByRole('link', { name: '과제 보러 가기' })).toBeVisible()
})

test('풀이 중인 응시만 있으면 아직 응시가 없는 것으로 본다', async ({ page }) => {
  await setup(page, [MANY[4]])
  await page.goto('/dashboard')
  await expect(page.getByText('아직 응시한 과제가 없어요')).toBeVisible()
})

test('응시가 1개여도 평균과 역량 6개가 바로 보이고, 선 대신 안내가 나온다', async ({ page }) => {
  await setup(page, [MANY[2]])
  await page.goto('/dashboard')
  const overall = page.getByRole('region', { name: '내 전체 응시 요약' })
  await expect(overall).toContainText('채점된 1회 평균')
  await expect(overall).toContainText('80')
  await expect(overall.getByRole('listitem')).toHaveCount(6)
  await expect(page.getByText('한 번 더 응시하면')).toBeVisible()
  await expect(page.getByRole('link', { name: '리포트 보기' })).toHaveAttribute('href', '/report/a3')
  await expect(page.getByRole('combobox')).toHaveCount(0) // 과제를 고르는 칸은 없다
})

test('여러 응시: 언어판은 한 과제로 묶어 평균하고, 채점 중과 풀이 중은 평균에서 뺀다', async ({ page }) => {
  await setup(page, MANY)
  await page.goto('/dashboard')
  const overall = page.getByRole('region', { name: '내 전체 응시 요약' })
  await expect(overall).toContainText('채점된 3회 평균')
  await expect(overall).toContainText('60') // (40+60+80)/3
  await expect(overall.getByText('AI 활용력').first()).toBeVisible()
  await expect(page.getByText('가장 강한 역량')).toBeVisible()
  await expect(page.getByText('기를 역량')).toBeVisible()
  const list = page.getByRole('region', { name: '최근 응시' })
  await expect(list.getByRole('listitem')).toHaveCount(4) // 풀이 중 제외
  await expect(list).toContainText('Python판')
  await expect(list).toContainText('채점 중')
})

test('목록에서 과제를 누르면 그 과제만 걸러지고 전체 보기로 돌아온다', async ({ page }) => {
  await setup(page, MANY)
  await page.goto('/dashboard')
  await page.getByRole('button', { name: '쿠폰 할인 중복 계산 오류' }).first().click()
  await expect(page).toHaveURL(/task=coupon-calc/)
  await expect(page.getByText('과제만 보고 있어요')).toBeVisible()
  await expect(page.getByRole('region', { name: '내 전체 응시 요약' })).toContainText('채점된 1회 평균')
  await page.getByRole('button', { name: '전체 보기' }).click()
  await expect(page.getByText('과제만 보고 있어요')).toHaveCount(0)
  await expect(page.getByRole('region', { name: '내 전체 응시 요약' })).toContainText('채점된 3회 평균')
})

test('언어판 이름으로 걸러도 기준 과제로 묶여 두 언어 응시가 함께 나온다', async ({ page }) => {
  await setup(page, MANY)
  await page.goto('/dashboard?task=order-deadlock')
  await expect(page.getByRole('region', { name: '내 전체 응시 요약' })).toContainText('채점된 2회 평균')
})

test('불러오지 못하면 오류와 다시 시도 버튼을 보여 준다', async ({ page }) => {
  await setup(page, 'error')
  await page.goto('/dashboard')
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible()
})
