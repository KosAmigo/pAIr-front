// 관리자 과제 콘솔의 '은퇴' 탭(자동으로 실전에서 빠진 과제, 버튼 없음)과 과제 카드의 노출 배지(노출 많음, 교체 필요).
// 노출 API 가 실패(404)하면 은퇴 탭이 숨고 목록은 그대로 보인다.
import { expect, test, type Page } from '@playwright/test'
import { mockApi, TASKS } from './mock'

const row = (code: string, o: Record<string, unknown> = {}) => ({
  code, title: `은퇴 ${code}`, track: 'DEV', format: 'CODE', minutes: 40, exposure: 'HIGH', exposureCompanies: 6,
  lastUsedAt: '2026-11-28T09:00:00Z', retired: true, retiredAt: '2026-12-01T09:00:00Z', freshInSlot: 3, ...o,
})

const EXPOSURE = {
  items: [
    row('R1', { title: '먼저 은퇴한 과제', retiredAt: '2026-11-20T09:00:00Z', freshInSlot: 0 }),
    row('R2', { title: '나중에 은퇴한 과제', selfTaskCode: 'S9', freshInSlot: 1, track: 'BIZ', minutes: 20, format: 'DOC' }),
    row('R3', { title: '날짜 없는 은퇴 과제', retiredAt: null }),
    row('W1', { title: '곧 빠질 과제', exposure: 'WARN', retired: false, retiredAt: null }),
  ],
}

async function setup(page: Page, status = 200, body: unknown = EXPOSURE) {
  await mockApi(page)
  await page.route((url) => url.pathname === '/api/admin/tasks/exposure', (route) =>
    status === 200 ? route.fulfill({ json: body }) : route.fulfill({ status, json: { message: 'nope' } }),
  )
}

test('은퇴 탭은 실전 오른쪽에 있고, 은퇴한 과제만 최근 순으로 보인다. 버튼은 없다', async ({ page }) => {
  await setup(page)
  await page.goto('/console/tasks')
  await expect(page.getByRole('tab', { name: /은퇴/ })).toBeVisible()
  const names = await page.getByRole('tablist', { name: '과제 상태' }).getByRole('tab').allInnerTexts()
  expect(names.map((n) => n.replace(/\s*\d+$/, '').trim())).toEqual(['검수 전', '자가진단', '실전', '은퇴'])
  const tab = page.getByRole('tab', { name: /은퇴/ })
  await expect(tab).toContainText('3')
  await tab.click()
  await expect(page).toHaveURL(/tab=retired/)

  const rows = page.getByTestId('retired-row')
  await expect(rows).toHaveCount(3)
  await expect(rows.nth(0)).toContainText('나중에 은퇴한 과제')
  await expect(rows.nth(1)).toContainText('먼저 은퇴한 과제')
  await expect(rows.nth(2)).toContainText('날짜 없는 은퇴 과제')
  await expect(page.getByText('곧 빠질 과제')).toHaveCount(0)
  await expect(rows.nth(0).getByTestId('retired-at')).toContainText('2026년 12월 1일')
  await expect(rows.nth(2).getByTestId('retired-at')).toHaveCount(0)
  await expect(rows.nth(0)).toContainText('2026년 11월 28일')

  await expect(rows.nth(0).getByTestId('retired-fresh')).toHaveAttribute('data-tone', 'caution')
  await expect(rows.nth(1).getByTestId('retired-fresh')).toHaveAttribute('data-tone', 'alert')
  await expect(rows.nth(2).getByTestId('retired-fresh')).toHaveAttribute('data-tone', 'normal')

  await expect(page.getByRole('button', { name: /숨기기/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /같은 칸 생성/ })).toHaveCount(0)

  // 자가진단으로 옮긴 줄에만 링크
  await expect(rows.nth(0).getByTestId('retired-self-link')).toHaveAttribute('href', '/console/tasks/S9')
  await expect(rows.nth(1).getByTestId('retired-self-link')).toHaveCount(0)
})

test('줄을 누르면 과제 상세로 간다', async ({ page }) => {
  await setup(page)
  await page.goto('/console/tasks?tab=retired')
  await page.getByRole('link', { name: '먼저 은퇴한 과제' }).click()
  await expect(page).toHaveURL(/\/console\/tasks\/R1$/)
})

test('은퇴한 과제가 없으면 탭 안에 한 줄만 나온다', async ({ page }) => {
  await setup(page, 200, { items: [row('W1', { exposure: 'WARN', retired: false })] })
  await page.goto('/console/tasks?tab=retired')
  await expect(page.getByTestId('retired-empty')).toHaveText('은퇴한 과제가 없어요')
  await expect(page.getByTestId('retired-row')).toHaveCount(0)
})

test('노출 API 가 404 면 은퇴 탭이 없고 과제 목록은 그대로 보인다', async ({ page }) => {
  await setup(page, 404)
  await page.goto('/console/tasks?tab=retired')
  await expect(page.getByRole('heading', { name: /과제를 만들고/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /은퇴/ })).toHaveCount(0)
  await expect(page.getByTestId('retired-row')).toHaveCount(0)
  await expect(page.getByRole('tab', { name: /노출 관리/ })).toHaveCount(0)
})

test('과제 카드에 노출 배지가 붙고, LOW 와 칸이 없는 과제에는 없다', async ({ page }) => {
  await setup(page, 404)
  const live = (id: string, extra: Record<string, unknown>) => ({ ...TASKS[3], id, title: `실전 ${id}`, ...extra })
  await page.route((url) => url.pathname === '/api/console/tasks', (route) =>
    route.fulfill({
      json: [
        live('X1', { exposure: 'WARN', exposureCompanies: 3 }),
        live('X2', { exposure: 'HIGH', exposureCompanies: 7 }),
        live('X3', { exposure: 'LOW', exposureCompanies: 1 }),
        live('X4', {}),
      ],
    }),
  )
  await page.goto('/console/tasks?tab=private')
  await expect(page.getByTestId('exposure-badge')).toHaveCount(2)
  await expect(page.locator('[data-level="WARN"]')).toHaveAttribute('title', '3개 회사가 사용')
  await expect(page.locator('[data-level="HIGH"]')).toContainText('교체 필요')
})
