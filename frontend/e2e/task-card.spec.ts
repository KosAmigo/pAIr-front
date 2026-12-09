// 자가진단 과제 카드: 카드 전체가 도전 링크, 건의 버튼은 따로, 풀던 응시가 있으면 선택 창, 과제 티어 보석
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './mock'

const TASKS = [
  { id: 'T1', type: 'dev', title: '로그 파서', minutes: 20, status: 'OPEN' },
  { id: 'T2', type: 'biz', title: '신규 기능 기획안', minutes: 40, status: 'OPEN', tier: 'GOLD', ratedCount: 12 },
]
const RESUME = [{ id: 'a-77', taskId: 'T2', status: 'SOLVING', startedAt: '2026-12-01T00:00:00Z', empty: false }]

async function setup(page: Page, attempts: unknown[] = []) {
  await page.setViewportSize({ width: 1280, height: 900 })
  await mockApi(page)
  const starts: string[] = []
  await page.route(
    (u) => u.pathname === '/api/credits',
    (r) => r.fulfill({ json: { balance: 100 } }),
  )
  await page.route(
    (u) => u.pathname === '/api/attempts',
    (r) => {
      if (r.request().method() !== 'POST') return r.fulfill({ json: attempts })
      starts.push(r.request().postDataJSON().taskId)
      return r.fulfill({ json: { attemptId: 'a-new' } })
    },
  )
  await page.route(
    (u) => u.pathname === '/api/tasks' || u.pathname.startsWith('/api/tasks/'),
    (r) => {
      const p = new URL(r.request().url()).pathname
      if (p === '/api/tasks') return r.fulfill({ json: TASKS })
      const t = TASKS.find((x) => p.endsWith(x.id))
      return r.fulfill({
        json: { ...t, description: ['설명'], requirements: [], notes: [], followUps: [], openFile: 'Main.java', editableFile: null },
      })
    },
  )
  await page.route(
    (u) => u.pathname === '/api/task-issues',
    (r) => r.fulfill({ json: { id: 1 } }),
  )
  return { starts }
}

const card = (page: Page, title: string) => page.getByRole('link', { name: new RegExp(`^${title},`) })

test('카드 아무 데나 누르면 도전하고, 도전 버튼과 직군 글자는 없다', async ({ page }) => {
  const { starts } = await setup(page)
  await page.goto('/tasks')
  const link = card(page, '로그 파서')
  await expect(link).toHaveAccessibleName('로그 파서, 개발, 20분, 티어 배치 중')
  const li = page.locator('main ul > li').first()
  await expect(li.getByRole('link', { name: '도전', exact: true })).toHaveCount(0)
  await expect(li).not.toContainText('개발')
  await expect(li).toContainText('20분')
  await expect(page.getByRole('region', { name: '추천 과제' })).not.toContainText('│')
  // 카드 오른쪽 아래 빈 곳을 눌러도 시작
  await link.click({ position: { x: 100, y: 100 } })
  await expect(page).toHaveURL(/\/exam\/a-new$/)
  expect(starts).toEqual(['T1'])
})

test('건의 버튼은 건의만 하고, 카드 다음 탭 순서로 따로 잡힌다', async ({ page }) => {
  const { starts } = await setup(page)
  await page.goto('/tasks')
  const link = card(page, '로그 파서')
  await link.focus()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: '로그 파서 문제 건의하기' })).toBeFocused()
  await page.getByRole('button', { name: '로그 파서 문제 건의하기' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page).toHaveURL(/\/tasks$/)
  expect(starts).toEqual([])
})

test('풀던 응시가 있으면 선택 창: 이어서 풀기가 기본, 처음부터 새로는 새 응시', async ({ page }) => {
  const { starts } = await setup(page, RESUME)
  await page.goto('/tasks')
  await card(page, '신규 기능 기획안').click()
  const dialog = page.getByRole('dialog', { name: '풀던 응시가 있어요' })
  await expect(dialog.getByRole('button', { name: '이어서 풀기' })).toBeFocused()
  await expect(page.getByRole('link', { name: '이어서 풀기' })).toHaveCount(0)
  await dialog.getByRole('button', { name: '이어서 풀기' }).click()
  await expect(page).toHaveURL(/\/exam\/a-77$/)
  expect(starts).toEqual([])

  await page.goto('/tasks')
  await card(page, '신규 기능 기획안').click()
  await page.getByRole('dialog').getByRole('button', { name: '처음부터 새로' }).click()
  await expect(page).toHaveURL(/\/exam\/a-new$/)
  expect(starts).toEqual(['T2'])
})

test('풀던 응시가 없으면 창 없이 바로 시작', async ({ page }) => {
  const { starts } = await setup(page, RESUME)
  await page.goto('/tasks')
  await card(page, '로그 파서').click()
  await expect(page).toHaveURL(/\/exam\/a-new$/)
  expect(starts).toEqual(['T1'])
})

test('과제 티어: 없으면 배치 중, 있으면 그 티어 수준', async ({ page }) => {
  await setup(page)
  await page.goto('/tasks')
  const tiers = page.getByTestId('task-tier')
  await expect(tiers.nth(0)).toHaveAttribute('title', '배치 중: 첫 응시 5회부터 티어가 정해져요')
  await expect(tiers.nth(1)).toHaveAttribute('title', '골드 수준 과제: 골드 응시자가 평균 50점쯤 받는 과제')
  await expect(card(page, '신규 기능 기획안')).toHaveAccessibleName('신규 기능 기획안, 비개발, 40분, 골드 수준 과제')
})
