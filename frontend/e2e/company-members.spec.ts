// 회사 회원 목록: 서버는 회원을 한 번에 주고, 화면은 20명씩 나눠 아래 쪽 번호로 넘긴다.
import { expect, test } from '@playwright/test'
import { mockApi } from './mock'
import type { AuthUser } from '../src/auth/auth'

const manager: AuthUser = {
  id: 1,
  email: 'manager@example.test',
  name: '매니저',
  role: 'MANAGER',
  companyId: 1,
  companyName: '회사',
  emailVerified: true,
  passwordChangeRequired: false,
}

const members = Array.from({ length: 25 }, (_, i) => ({
  id: i + 1,
  name: `회원${String(i + 1).padStart(2, '0')}`,
  email: `m${i + 1}@example.test`,
  role: i === 0 ? 'MANAGER' : 'PROCTOR',
  status: 'ACTIVE',
  emailVerified: true,
  passwordChangeRequired: false,
}))

test('회원이 20명을 넘으면 쪽 번호로 나눠 보여 준다', async ({ page }) => {
  await mockApi(page, manager)
  await page.route('**/api/console/company/members', (route) => route.fulfill({ json: { companyId: 1, members } }))
  await page.goto('/console/members')

  const list = page.getByRole('list').filter({ hasText: '회원01' })
  await expect(list.getByRole('listitem')).toHaveCount(20)
  await expect(page.getByText('회원21')).toHaveCount(0)

  const pages = page.getByRole('navigation', { name: '회사 회원 페이지' })
  await expect(pages.getByRole('button', { name: '1쪽' })).toHaveAttribute('aria-current', 'page')
  await pages.getByRole('button', { name: '2쪽' }).click()
  await expect(page.getByText('회원21 ·')).toBeVisible()
  await expect(page.getByText('회원01 ·')).toHaveCount(0)
  await expect(pages.getByRole('button', { name: '다음' })).toBeDisabled()
})

test('한 쪽에 다 들어가면 쪽 번호를 보여 주지 않는다', async ({ page }) => {
  await mockApi(page, manager)
  await page.route('**/api/console/company/members', (route) => route.fulfill({ json: { companyId: 1, members: members.slice(0, 3) } }))
  await page.goto('/console/members')
  await expect(page.getByText('회원03 ·')).toBeVisible()
  await expect(page.getByRole('navigation', { name: '회사 회원 페이지' })).toHaveCount(0)
})
