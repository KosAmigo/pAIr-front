// 실전 과제 노출 관리: 관리자 과제 콘솔의 '노출 관리' 탭(교체 목록), 숨기기 확인창, 같은 칸 생성 이동,
// 배지(노출 많음, 교체 필요). 노출 API 가 실패(404)하면 탭이 숨고 목록은 그대로 보인다.
import { expect, test, type Page } from '@playwright/test'
import { mockApi, TASKS } from './mock'

const row = (code: string, exposure: string, companies: number, o: Record<string, unknown> = {}) => ({
  code, title: `노출 과제 ${code}`, track: 'DEV', format: 'CODE', minutes: 40, exposure, exposureCompanies: companies,
  lastUsedAt: '2026-11-28T09:00:00Z', status: 'OPEN', freshInSlot: 3, ...o,
})

const EXPOSURE = {
  warnCompanies: 3,
  highCompanies: 5,
  items: [
    row('W1', 'WARN', 3, { title: '노출 많음 과제', freshInSlot: 2 }),
    row('H1', 'HIGH', 6, { title: '교체 필요 과제', freshInSlot: 0, track: 'BIZ', minutes: 20, format: 'DOC' }),
    row('H2', 'HIGH', 5, { title: '남은 하나 과제', freshInSlot: 1 }),
  ],
}

async function setup(page: Page, exposureStatus = 200) {
  await mockApi(page)
  const calls: string[] = []
  let hidden: string[] = []
  await page.route((url) => url.pathname === '/api/admin/tasks/exposure', (route) =>
    exposureStatus === 200
      ? route.fulfill({ json: { ...EXPOSURE, items: EXPOSURE.items.filter((t) => !hidden.includes(t.code)) } })
      : route.fulfill({ status: exposureStatus, json: { message: 'nope' } }),
  )
  await page.route((url) => /^\/api\/console\/tasks\/[^/]+\/hide$/.test(url.pathname), (route) => {
    const code = decodeURIComponent(new URL(route.request().url()).pathname.split('/')[4])
    calls.push(`${route.request().method()} hide ${code}`)
    hidden = [...hidden, code]
    return route.fulfill({ json: { ...TASKS[0], id: code, status: 'HIDDEN' } })
  })
  return { calls }
}

test('노출 관리 탭에 기준 문구와 교체 목록이 보이고, 교체 필요가 먼저 온다', async ({ page }) => {
  await setup(page)
  await page.goto('/console/tasks')
  const tab = page.getByRole('tab', { name: /노출 관리/ })
  await expect(tab).toBeVisible()
  await tab.click()
  await expect(page).toHaveURL(/view=exposure/)
  await expect(page.getByTestId('exposure-criteria')).toHaveText('3곳 이상 노출 많음, 5곳 이상 교체 필요')

  const rows = page.getByTestId('exposure-row')
  await expect(rows).toHaveCount(3)
  await expect(rows.nth(0)).toContainText('교체 필요 과제')
  await expect(rows.nth(0)).toContainText('2026년 11월 28일')
  await expect(rows.nth(0).getByTestId('exposure-badge')).toHaveText(/교체 필요/)
  await expect(rows.nth(0).getByTestId('exposure-badge')).toHaveAttribute('title', '6개 회사가 사용')
  await expect(rows.nth(2).getByTestId('exposure-badge')).toHaveAttribute('data-level', 'WARN')

  // 남은 과제 0~1개는 강조
  await expect(rows.nth(0).getByTestId('exposure-fresh')).toHaveText('같은 칸 남은 과제 0개')
  await expect(rows.nth(0).getByTestId('exposure-fresh')).toHaveAttribute('data-tone', 'alert')
  await expect(rows.nth(1).getByTestId('exposure-fresh')).toHaveAttribute('data-tone', 'caution')
  await expect(rows.nth(2).getByTestId('exposure-fresh')).toHaveAttribute('data-tone', 'normal')
})

test('숨기기는 확인창을 거치고, 취소하면 아무것도 안 하며, 확인하면 줄이 빠진다', async ({ page }) => {
  const { calls } = await setup(page)
  await page.goto('/console/tasks?view=exposure')
  await page.getByRole('button', { name: '교체 필요 과제 숨기기' }).click()

  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('교체 필요 과제')
  await dialog.getByRole('button', { name: '취소' }).click()
  await expect(dialog).toHaveCount(0)
  expect(calls).toHaveLength(0)

  await page.getByRole('button', { name: '교체 필요 과제 숨기기' }).click()
  await page.getByRole('dialog').getByRole('button', { name: '숨기기', exact: true }).click()
  await expect(page.getByTestId('exposure-row')).toHaveCount(2)
  await expect(page.getByText('교체 필요 과제')).toHaveCount(0)
  expect(calls).toEqual(['POST hide H1'])
})

test('같은 칸 생성은 직군, 시간, 실전 용도를 채운 과제 생성 화면으로 간다', async ({ page }) => {
  await setup(page)
  await page.goto('/console/tasks?view=exposure')
  await page.getByTestId('exposure-row').first().getByRole('link', { name: '같은 칸 생성' }).click()
  await expect(page).toHaveURL(/\/console\/tasks\/new\?track=BIZ&minutes=20&usage=LIVE/)
  await expect(page.getByRole('radio', { name: /비개발/ })).toBeChecked()
  await expect(page.getByRole('radio', { name: /20분/ })).toBeChecked()
  await expect(page.getByRole('radio', { name: /실전/ })).toBeChecked()
})

test('노출 API 가 404 면 노출 관리 탭이 없고 과제 목록은 그대로 보인다', async ({ page }) => {
  await setup(page, 404)
  await page.goto('/console/tasks?view=exposure')
  await expect(page.getByRole('heading', { name: /과제를 만들고/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /노출 관리/ })).toHaveCount(0)
  await expect(page.getByTestId('exposure-row')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '검수 전 로그 파서' })).toBeVisible()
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
