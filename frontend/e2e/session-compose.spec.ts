// 회차 만들기의 빠른 구성: 직무, 총 시간, 중점을 고르면 칸이 채워지고 '다른 과제로' 로 바꾼다.
// options API 가 실패하면 빠른 구성 탭을 숨기고 직접 고르기만 보여 준다.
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

const live = (id: string, title: string, minutes: number) => ({
  id,
  type: 'dev',
  track: 'DEV',
  title,
  minutes,
  usage: 'LIVE',
  parentId: null,
  status: 'OPEN',
  publishedAt: null,
  updatedAt: null,
  summary: `${title} 요약`,
  format: 'CODE',
  competencies: ['control', 'usage'],
  otherCompanyUses: 2,
  usedByMyCompany: false,
})
const TASKS = [live('L1', '결제 장애 원인 분석', 20), live('L2', '재고 차감 동시성 문제', 20), live('L3', '쿠폰 중복 할인 계산', 40)]

const composeTask = (id: string, title: string, minutes: number, extra = {}) => ({
  id,
  code: id,
  title,
  summary: `${title} 요약`,
  track: 'DEV',
  format: 'CODE',
  minutes,
  competencies: ['control', 'usage'],
  otherCompanyUses: 3,
  usedByMyCompany: true,
  ...extra,
})

const OPTIONS = {
  jobs: [
    { key: 'DEV', label: '개발' },
    { key: 'BIZ', label: '비개발' },
    { key: 'MIX', label: '혼합' },
  ],
  totals: [40, 60, 80, 120],
  focuses: [
    { key: 'BALANCE', label: '균형', description: '여섯 역량을 고르게 봐요', competencies: ['usage', 'control'] },
    { key: 'VERIFY', label: '검증', description: 'AI 답을 확인하는 힘을 봐요', competencies: ['control', 'delivery'] },
    { key: 'DECOMPOSE', label: '분해', description: '문제를 나누는 힘을 봐요', competencies: ['decomposition', 'delegation'] },
    { key: 'JUDGE', label: '판단', description: '맡길 일을 가려내요', competencies: ['delegation', 'potential'] },
    { key: 'DELIVER', label: '완성', description: '끝까지 만들어 내요', competencies: ['delivery', 'usage'] },
  ],
  slots: {
    DEV: {
      '40': [
        { format: 'CODE', minutes: 20 },
        { format: 'CODE', minutes: 20 },
      ],
    },
  },
}

async function setup(page: Page, optionsStatus: number) {
  await mockApi(page, manager)
  const calls: { path: string; body: any }[] = []
  const posted: any[] = []
  await page.route(
    (url) => url.pathname === '/api/credits',
    (route) => route.fulfill({ json: { balance: 0 } }),
  )
  await page.route(
    (url) => url.pathname === '/api/console/tasks',
    (route) => route.fulfill({ json: TASKS }),
  )
  await page.route(
    (url) => url.pathname === '/api/console/session-compose/options',
    (route) =>
      optionsStatus === 200 ? route.fulfill({ json: OPTIONS }) : route.fulfill({ status: optionsStatus, json: { message: 'nope' } }),
  )
  await page.route(
    (url) => url.pathname === '/api/console/session-compose/suggest',
    (route) => {
      calls.push({ path: 'suggest', body: route.request().postDataJSON() })
      return route.fulfill({
        json: {
          slots: [
            { index: 0, format: 'CODE', minutes: 20, task: composeTask('L1', '결제 장애 원인 분석', 20), candidates: 4 },
            {
              index: 1,
              format: 'CODE',
              minutes: 20,
              task: composeTask('L2', '재고 차감 동시성 문제', 20, { otherCompanyUses: 0, usedByMyCompany: false }),
              candidates: 4,
            },
          ],
        },
      })
    },
  )
  await page.route(
    (url) => url.pathname === '/api/console/session-compose/next',
    (route) => {
      const body = route.request().postDataJSON()
      calls.push({ path: 'next', body })
      return route.fulfill({ json: { task: composeTask('L9', '새로 뽑힌 과제', 20), candidates: 2 } })
    },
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
  return { calls, posted }
}

test('빠른 구성: 세 가지를 고르면 칸이 채워지고, 다른 과제로 바꾸면 지금 과제를 제외하고 요청한다', async ({ page }) => {
  const { calls, posted } = await setup(page, 200)
  const tabs = page.getByRole('tablist', { name: '과제 고르는 방식' })
  await expect(tabs.getByRole('tab', { name: '빠른 구성' })).toHaveAttribute('aria-selected', 'true')

  await page.getByRole('radio', { name: '개발', exact: true }).click()
  await page.getByRole('radio', { name: '40분' }).click()
  expect(calls).toHaveLength(0) // 셋 다 고르기 전에는 부르지 않는다
  await page.getByRole('radio', { name: /^균형/ }).click()

  const slots = page.getByTestId('compose-slot')
  await expect(slots).toHaveCount(2)
  await expect(slots.nth(0)).toContainText('코드')
  await expect(slots.nth(0)).toContainText('결제 장애 원인 분석')
  await expect(slots.nth(0)).toContainText('AI 통제력')
  await expect(slots.nth(0)).toContainText('다른 회사 3회 사용')
  await expect(slots.nth(0)).toContainText('우리 회사 사용함')
  await expect(slots.nth(1)).not.toContainText('우리 회사 사용함')
  expect(calls[0]).toEqual({ path: 'suggest', body: { job: 'DEV', totalMinutes: 40, focus: 'BALANCE' } })

  await slots.nth(1).getByRole('button', { name: '다른 과제로' }).click()
  await expect(slots.nth(1)).toContainText('새로 뽑힌 과제')
  await expect(slots.nth(0)).toContainText('결제 장애 원인 분석')
  expect(calls[1].body).toMatchObject({ index: 1, excludeTaskIds: ['L1', 'L2'], focus: 'BALANCE' })

  // 고른 결과가 직접 고르기의 선택 목록으로 들어가고, 회차를 만들 때 focus 가 함께 간다
  await tabs.getByRole('tab', { name: '직접 고르기' }).click()
  await expect(page.getByRole('region', { name: '고른 과제' }).getByRole('listitem')).toHaveCount(2)
  await page.getByRole('textbox', { name: '회차 이름' }).fill('테스트 회차')
  await page.getByRole('button', { name: '회차 만들기' }).click()
  await expect.poll(() => posted.length).toBe(1)
  expect(posted[0].focus).toBe('BALANCE')
  expect(posted[0].taskIds).toEqual(['L1', 'L9'])
})

test('빠른 구성: 후보가 없는 칸은 안내 문구를 보인다', async ({ page }) => {
  await setup(page, 200)
  await page.route(
    (url) => url.pathname === '/api/console/session-compose/suggest',
    (route) => route.fulfill({ json: { slots: [{ index: 0, format: 'DOC', minutes: 20, task: null, candidates: 0 }] } }),
  )
  await page.getByRole('radio', { name: '개발', exact: true }).click()
  await page.getByRole('radio', { name: '40분' }).click()
  await page.getByRole('radio', { name: /^검증/ }).click()
  await expect(page.getByTestId('compose-slot')).toContainText('이 조건의 과제가 없어요. 직접 고르기에서 골라 주세요')
})

test('빠른 구성: 교체 필요 과제가 채워지면 배지와 안내가 보이고, 직접 고르기 줄에도 배지가 붙는다', async ({ page }) => {
  await setup(page, 200)
  await page.route(
    (url) => url.pathname === '/api/console/tasks',
    (route) =>
      route.fulfill({
        json: [{ ...TASKS[0], exposure: 'HIGH', exposureCompanies: 6 }, { ...TASKS[1], exposure: 'WARN', exposureCompanies: 3 }, TASKS[2]],
      }),
  )
  await page.route(
    (url) => url.pathname === '/api/console/session-compose/suggest',
    (route) =>
      route.fulfill({
        json: {
          slots: [
            {
              index: 0,
              format: 'CODE',
              minutes: 20,
              task: composeTask('L1', '결제 장애 원인 분석', 20, { exposure: 'HIGH', exposureCompanies: 6 }),
              candidates: 1,
            },
            {
              index: 1,
              format: 'CODE',
              minutes: 20,
              task: composeTask('L2', '재고 차감 동시성 문제', 20, { exposure: 'LOW', exposureCompanies: 0 }),
              candidates: 4,
            },
          ],
        },
      }),
  )
  // setup 이 이미 과제 목록을 한 번 받아 갔다. 위에서 바꾼 응답으로 다시 받게 새로 불러온다(안 그러면 먼저 받은 목록이 남아 가끔 실패한다)
  await page.reload()
  await expect(page.getByRole('heading', { name: '회차 만들기' })).toBeVisible()
  await page.getByRole('radio', { name: '개발', exact: true }).click()
  await page.getByRole('radio', { name: '40분' }).click()
  await page.getByRole('radio', { name: /^균형/ }).click()
  const slots = page.getByTestId('compose-slot')
  await expect(slots.nth(0).getByTestId('exposure-badge')).toHaveText(/교체 필요/)
  await expect(slots.nth(0).getByTestId('exposure-badge')).toHaveAttribute('title', '6개 회사가 사용')
  await expect(slots.nth(1).getByTestId('exposure-badge')).toHaveCount(0)
  await expect(page.getByTestId('compose-high-notice')).toHaveText('다른 후보가 없어 교체 필요 과제를 넣었어요')

  await page.getByRole('tablist', { name: '과제 고르는 방식' }).getByRole('tab', { name: '직접 고르기' }).click()
  await page.getByRole('textbox', { name: '과제 검색' }).fill('요약')
  await expect(page.getByRole('checkbox', { name: /결제 장애 원인 분석/ }).getByTestId('exposure-badge')).toHaveAttribute(
    'data-level',
    'HIGH',
  )
  await expect(page.getByRole('checkbox', { name: /재고 차감 동시성 문제/ }).getByTestId('exposure-badge')).toHaveAttribute(
    'data-level',
    'WARN',
  )
  await expect(page.getByRole('checkbox', { name: /쿠폰 중복 할인 계산/ }).getByTestId('exposure-badge')).toHaveCount(0)
})

for (const status of [404, 500]) {
  test(`options 가 ${status} 로 실패하면 빠른 구성 탭을 숨기고 직접 고르기만 보인다`, async ({ page }) => {
    await setup(page, status)
    await expect(page.getByRole('radiogroup', { name: '트랙' })).toBeVisible()
    await expect(page.getByRole('tablist', { name: '과제 고르는 방식' })).toHaveCount(0)
    await expect(page.getByTestId('quick-compose')).toHaveCount(0)
    // 직접 고르기: 형식 태그, 역량, 노출 표시, 역량 필터
    await page.getByRole('textbox', { name: '과제 검색' }).fill('요약') // 제목이 아니라 요약으로도 찾는다
    const row = page.getByRole('checkbox', { name: /결제 장애 원인 분석/ })
    await expect(row).toContainText('코드')
    await expect(row).toContainText('AI 통제력')
    await expect(row).toContainText('다른 회사 2회 사용')
    await expect(page.getByRole('status').filter({ hasText: '검색 결과 3개' })).toBeVisible()
    await page.getByRole('group', { name: '역량 필터' }).getByRole('button', { name: 'AI 활용력' }).click()
    await expect(page.getByRole('status').filter({ hasText: '검색 결과 3개' })).toBeVisible()
  })
}
