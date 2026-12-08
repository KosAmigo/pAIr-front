// 실전 과제 카드의 노출 배지(노출 많음, 교체 필요). 노출 관리는 백엔드가 자동으로 해서 관리 화면은 없다.
import { expect, test } from '@playwright/test'
import { mockApi, TASKS } from './mock'

test('과제 카드에 노출 배지가 붙고, LOW 와 칸이 없는 과제에는 없다. 노출 관리 탭은 없다', async ({ page }) => {
  await mockApi(page)
  const live = (id: string, extra: Record<string, unknown>) => ({ ...TASKS[3], id, title: `실전 ${id}`, ...extra })
  await page.route(
    (url) => url.pathname === '/api/console/tasks',
    (route) =>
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
  await expect(page.getByRole('tab', { name: /노출 관리|은퇴/ })).toHaveCount(0)
})
