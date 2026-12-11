import { expect, test } from '@playwright/test'
import { mockApi } from './mock'

// 검수 전 탭: 자동 검사 결과(전체 / 검사 통과 / 검사 실패)로 나눠 본다. 검사 기록이 없는 과제는 전체에만 나온다.
const draft = (id: string, title: string, extra: Record<string, unknown>) => ({
  id,
  type: 'dev',
  track: 'DEV',
  title,
  summary: '요약',
  minutes: 40,
  usage: 'SELF',
  parentId: null,
  status: 'HIDDEN',
  publishedAt: null,
  updatedAt: '2026-11-20T00:00:00Z',
  createdAt: '2026-11-20T00:00:00Z',
  ...extra,
})

test('검사 실패 칩을 누르면 실패한 과제만 보이고, 선택은 주소에 남는다', async ({ page }) => {
  await mockApi(page)
  const rows = [
    draft('P1', '통과 과제', { generated: true, checksOk: true }),
    draft('F1', '실패 과제', { generated: true, checksOk: false }),
    draft('M1', '손으로 만든 과제', { generated: false }),
  ]
  await page.route(
    (url) => url.pathname === '/api/console/tasks',
    (route) => route.fulfill({ json: rows }),
  )
  await page.goto('/console/tasks?tab=draft')
  const group = page.getByRole('radiogroup', { name: '자동 검사 결과' })
  await expect(page.getByText('통과 과제')).toBeVisible()
  await expect(page.getByText('손으로 만든 과제')).toBeVisible()
  await expect(group.getByRole('radio', { name: /전체/ })).toHaveAttribute('aria-checked', 'true')
  await expect(group.getByRole('radio', { name: /검사 통과/ })).toContainText('1')
  await expect(group.getByRole('radio', { name: /검사 실패/ })).toContainText('1')

  await group.getByRole('radio', { name: /검사 실패/ }).click()
  await expect(page).toHaveURL(/check=fail/)
  await expect(page.getByText('실패 과제')).toBeVisible()
  await expect(page.getByText('통과 과제')).toHaveCount(0)
  await expect(page.getByText('손으로 만든 과제')).toHaveCount(0)

  await group.getByRole('radio', { name: /전체/ }).click()
  await expect(page.getByText('통과 과제')).toBeVisible()
})
