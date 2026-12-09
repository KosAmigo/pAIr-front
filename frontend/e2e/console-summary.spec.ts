// 콘솔 화면 맨 위 요약 카드: 회사(도입 문의, 회사)와 문제 건의(상태별 건수)가 숫자로 보인다.
import { expect, test } from '@playwright/test'
import { mockApi } from './mock'

test('회사 화면 요약 카드에 도입 문의와 회사 수가 보인다', async ({ page }) => {
  await mockApi(page)
  const inquiry = (id: number, status: string, dismissed = false) => ({
    id,
    companyName: `문의${id}`,
    businessNumber: '111-11-11111',
    businessNumberVerified: false,
    contactName: '담당',
    contactEmail: 'a@example.test',
    message: '',
    status,
    dismissed,
    createdAt: '2026-12-01T00:00:00Z',
  })
  await page.route(
    (url) => url.pathname === '/api/admin/company-inquiries',
    (route) => route.fulfill({ json: [inquiry(1, 'PENDING'), inquiry(2, 'PENDING'), inquiry(3, 'APPROVED', true)] }),
  )
  await page.route(
    (url) => url.pathname === '/api/admin/companies',
    (route) => route.fulfill({ json: [{ id: 9, name: '아미고테크' }] }),
  )
  await page.goto('/console/companies')

  const tiles = page.getByRole('group', { name: '회사 현황' })
  // 숨긴 문의(처리 후 X 로 숨긴 것)는 세지 않는다
  await expect(tiles.getByText('도입 문의').locator('xpath=ancestor::*[2]')).toContainText('2')
  await expect(tiles.getByText('회사', { exact: true }).locator('xpath=ancestor::*[2]')).toContainText('1')
  await expect(page.getByText('새 도입 문의 2개가 승인을 기다려요')).toBeVisible()
})

test('문제 건의 화면 요약 카드에 상태별 건수가 보이고, 누르면 그 상태로 거른다', async ({ page }) => {
  await mockApi(page)
  const totals: Record<string, number> = { NEW: 3, IN_REVIEW: 2, RESOLVED: 5, CLOSED: 1 }
  const asked: (string | null)[] = []
  await page.route(
    (url) => url.pathname === '/api/admin/task-issues',
    (route) => {
      const status = new URL(route.request().url()).searchParams.get('status')
      asked.push(status)
      const total = status ? totals[status] : 11
      return route.fulfill({ json: { items: [], page: 0, size: 20, totalElements: total, totalPages: 1 } })
    },
  )
  await page.goto('/console/task-issues')

  const tiles = page.getByRole('group', { name: '상태별 건의 수' })
  await expect(tiles.getByRole('button', { name: /접수/ })).toContainText('3')
  await expect(tiles.getByRole('button', { name: /확인 중/ })).toContainText('2')
  await expect(tiles.getByRole('button', { name: /반영 완료/ })).toContainText('5')
  await expect(tiles.getByRole('button', { name: /종료/ })).toContainText('1')
  await expect(page.getByText('새로 접수된 건의 3개를 확인해 주세요')).toBeVisible()

  await tiles.getByRole('button', { name: /반영 완료/ }).click()
  await expect(tiles.getByRole('button', { name: /반영 완료/ })).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => asked.at(-1)).toBe('RESOLVED')
})
