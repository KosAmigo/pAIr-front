// 입장 링크의 토큰은 읽자마자 주소에서 지운다 (공용 PC 의 브라우저 기록에 남지 않게). 새로고침해도 이 탭에서는 입장이 이어진다.
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './mock'

const INVITE = 'C'.repeat(43)

const entry = (over: Record<string, unknown> = {}) => ({
  sessionTitle: '토큰 회차',
  companyName: '테스트 기업',
  name: '김응시',
  email: 'kim@example.test',
  startsAt: '2099-01-01T01:00:00Z',
  endsAt: '2099-01-01T03:00:00Z',
  serverNow: new Date().toISOString(),
  phase: 'UPCOMING',
  proctoring: false,
  consented: false,
  startedAt: null,
  submittedAt: null,
  taskIds: [],
  attempts: {},
  tasks: [],
  linkExpired: false,
  serverVision: false,
  serverVisionReady: false,
  consentVersionRequired: 'v2',
  ...over,
})

async function mockEntry(page: Page, body: unknown) {
  await mockApi(page)
  const tokens: string[] = []
  await page.route(
    (url) => url.pathname === `/api/entry/${INVITE}`,
    (route) => {
      tokens.push(INVITE)
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
    },
  )
  await page.route(
    (url) => url.pathname.startsWith(`/api/entry/${INVITE}/`),
    (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  )
  return tokens
}

test('입장 화면이 토큰을 주소에서 지우고, 새로고침해도 입장이 유지된다', async ({ page }) => {
  const tokens = await mockEntry(page, entry())
  await page.goto(`/entry?invite=${INVITE}`)
  await expect(page.getByRole('heading', { name: '시험 정보를 확인하세요' })).toBeVisible()
  await expect.poll(() => new URL(page.url()).search).toBe('')
  expect(page.url()).not.toContain(INVITE)

  await page.reload()
  await expect(page.getByRole('heading', { name: '시험 정보를 확인하세요' })).toBeVisible()
  expect(page.url()).not.toContain(INVITE)
  expect(tokens.length).toBeGreaterThanOrEqual(2) // 새로고침 뒤에도 같은 토큰으로 입장 정보를 다시 읽었다
})

test('끝난 시험은 개인정보 없이 끝났다는 안내만 보이고, 저장된 토큰도 지워진다', async ({ page }) => {
  await mockEntry(page, entry({ phase: 'ENDED', name: null, email: null, companyName: null }))
  await page.goto(`/entry?invite=${INVITE}`)
  await expect(page.getByRole('heading', { name: '시험 시간이 끝났습니다' })).toBeVisible()
  await expect(page.getByText('김응시')).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('pair:entry-invite'))).toBeNull()
})

test('취소된 회차는 취소 안내를 보인다', async ({ page }) => {
  await mockEntry(page, entry({ phase: 'CANCELED', name: null, email: null, companyName: null }))
  await page.goto(`/entry?invite=${INVITE}`)
  await expect(page.getByRole('heading', { name: '취소된 시험입니다' })).toBeVisible()
})
