// 회사 번호(DB 키)는 화면에 내지 않고 회사 이름만 보여 준다: 회차 목록·회사 고르기, 회차 상세, 회사 회원(매니저)
// (회차 만들기는 관리자가 들어갈 수 없어 기업 회원의 회사로만 만든다: session-permissions.spec.ts)
import { expect, test, type Page } from '@playwright/test'
import type { AuthUser } from '../src/auth/auth'
import { mockApi } from './mock'

const session = (id: number, companyId: number, companyName: string, title: string) => ({
  id,
  companyId,
  companyName,
  title,
  startsAt: '2030-01-01T01:00:00Z',
  endsAt: '2030-01-01T03:00:00Z',
  proctoring: true,
  phase: 'UPCOMING',
  taskIds: [],
  participants: 0,
  entered: 0,
  submitted: 0,
  canceledAt: null,
  unreviewedEvents: 0,
  createdAt: '2026-11-01T00:00:00Z',
})
const SESSIONS = [session(7, 4, '아미고테크', '12월 신입 시험'), session(8, 5, '안조박초', '안조 시험')]

async function adminSetup(page: Page) {
  await mockApi(page)
  await page.route(
    (url) => url.pathname === '/api/console/sessions',
    (route) => route.fulfill({ json: SESSIONS }),
  )
  await page.route(
    (url) => url.pathname === '/api/console/sessions/7',
    (route) => route.fulfill({ json: { session: SESSIONS[0], serverNow: new Date().toISOString(), closedAt: null, participants: [] } }),
  )
  await page.route(
    (url) => url.pathname === '/api/admin/companies',
    (route) =>
      route.fulfill({
        json: [
          { id: 4, name: '아미고테크', businessNo: '1', contact: '박', createdAt: '2026-11-01T00:00:00Z' },
          { id: 5, name: '안조박초', businessNo: '2', contact: '김', createdAt: '2026-11-01T00:00:00Z' },
        ],
      }),
  )
}

test('회차 목록과 회사 고르기는 회사 이름만 보여 준다', async ({ page }) => {
  await adminSetup(page)
  await page.goto('/console/sessions')
  await expect(page.getByText('아미고테크').first()).toBeVisible()
  await expect(page.getByText(/회사 #\d/)).toHaveCount(0)
  await page.getByRole('combobox', { name: '회사' }).click()
  await expect(page.getByRole('option', { name: '아미고테크' })).toBeVisible()
  await expect(page.getByRole('option', { name: '안조박초' })).toBeVisible()
  await expect(page.getByRole('option', { name: /#\d/ })).toHaveCount(0)
})

test('회차 상세의 회사 칸은 회사 이름', async ({ page }) => {
  await adminSetup(page)
  await page.goto('/console/sessions/7')
  await expect(page.getByRole('link', { name: '아미고테크' })).toHaveAttribute('href', '/console/companies/4')
  await expect(page.getByText(/회사 #\d/)).toHaveCount(0)
})

test('매니저의 회사 회원 화면에 회사 번호가 없다', async ({ page }) => {
  const manager: AuthUser = {
    id: 2,
    email: 'manager@example.test',
    name: '매니저',
    role: 'MANAGER',
    companyId: 4,
    companyName: '아미고테크',
    emailVerified: true,
    passwordChangeRequired: false,
  }
  await mockApi(page, manager)
  await page.route(
    (url) => url.pathname === '/api/credits',
    (route) => route.fulfill({ json: { balance: 0 } }),
  )
  await page.route(
    (url) => url.pathname === '/api/console/company/members',
    (route) => route.fulfill({ json: { companyId: 4, members: [] } }),
  )
  await page.goto('/console/members')
  await expect(page.getByText('아미고테크').first()).toBeVisible()
  await expect(page.getByText(/회사 #\d/)).toHaveCount(0)
})
