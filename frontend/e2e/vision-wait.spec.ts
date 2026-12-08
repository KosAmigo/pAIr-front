// 서버 추론 회차: 추론 서버가 준비되지 않았으면 입장 단계 대신 안내를 보이고, 준비되면 새로고침 없이 자동으로 넘어간다.
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './mock'

const INVITE = 'B'.repeat(43)

const entry = (over: Record<string, unknown> = {}) => ({
  sessionTitle: '서버 추론 회차',
  companyName: '테스트 기업',
  name: '김응시',
  email: 'kim@example.test',
  startsAt: '2099-01-01T01:00:00Z',
  endsAt: '2099-01-01T03:00:00Z',
  serverNow: new Date().toISOString(),
  phase: 'UPCOMING',
  proctoring: true,
  consented: false,
  startedAt: null,
  submittedAt: null,
  taskIds: [],
  attempts: {},
  tasks: [],
  linkExpired: false,
  serverVision: true,
  serverVisionReady: false,
  consentVersionRequired: 'v3',
  ...over,
})

/** 입장 정보 응답을 순서대로 돌려준다. 마지막 응답은 계속 반복한다. 요청 횟수를 센다 */
async function mockEntry(page: Page, replies: { status: number; body: unknown }[]) {
  await mockApi(page)
  const calls = { count: 0 }
  await page.route(
    (url) => url.pathname === `/api/entry/${INVITE}`,
    (route) => {
      const reply = replies[Math.min(calls.count, replies.length - 1)]
      calls.count += 1
      return route.fulfill({ status: reply.status, contentType: 'application/json', body: JSON.stringify(reply.body) })
    },
  )
  await page.route(
    (url) => url.pathname.startsWith(`/api/entry/${INVITE}/`),
    (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  )
  return calls
}

test('추론 서버가 준비되지 않았으면 안내만 보이고, 준비됨으로 바뀌면 새로고침 없이 입장 단계로 넘어간다', async ({ page }) => {
  const calls = await mockEntry(page, [
    { status: 200, body: entry() },
    { status: 200, body: entry({ serverVisionReady: true }) },
  ])
  await page.goto(`/entry?invite=${INVITE}`)

  await expect(page.getByRole('heading', { name: '카메라 감독을 준비하고 있습니다' })).toBeVisible()
  await expect(page.getByText('AI 카메라 감독이 켜져야 입장할 수 있습니다')).toBeVisible()
  await expect(page.getByRole('button', { name: /맞습니다/ })).toHaveCount(0)

  // 10초마다 다시 읽는다. 준비됨 응답이 오면 안내가 사라지고 시험 정보 단계가 나온다
  await expect(page.getByRole('heading', { name: '시험 정보를 확인하세요' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('heading', { name: '카메라 감독을 준비하고 있습니다' })).toHaveCount(0)
  expect(calls.count).toBe(2)
})

test('서버 추론을 요구하지 않거나 준비된 회차는 안내 없이 바로 입장 단계가 나온다', async ({ page }) => {
  await mockEntry(page, [{ status: 200, body: entry({ serverVision: false, serverVisionReady: false, consentVersionRequired: 'v2' }) }])
  await page.goto(`/entry?invite=${INVITE}`)
  await expect(page.getByRole('heading', { name: '시험 정보를 확인하세요' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '카메라 감독을 준비하고 있습니다' })).toHaveCount(0)
})

test('처음 불러오기가 일시 오류(503)로 실패해도 다시 시도해서 입장 화면이 나온다', async ({ page }) => {
  const calls = await mockEntry(page, [
    { status: 503, body: { message: '잠시 후 다시 시도해 주세요.' } },
    { status: 200, body: entry({ serverVisionReady: true }) },
  ])
  await page.goto(`/entry?invite=${INVITE}`)
  await expect(page.getByRole('heading', { name: '시험 정보를 확인하세요' })).toBeVisible({ timeout: 15_000 })
  expect(calls.count).toBe(2)
  await expect(page.getByRole('heading', { name: '입장할 수 없습니다' })).toHaveCount(0)
})

test('입장 링크가 틀린 경우(404)는 다시 시도하지 않고 바로 안내한다', async ({ page }) => {
  const calls = await mockEntry(page, [{ status: 404, body: { message: '입장 링크가 올바르지 않습니다.' } }])
  await page.goto(`/entry?invite=${INVITE}`)
  await expect(page.getByRole('heading', { name: '입장할 수 없습니다' })).toBeVisible()
  expect(calls.count).toBe(1)
})
