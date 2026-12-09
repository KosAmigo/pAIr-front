// 서버 현황 콘솔: 상태 배지, 진행 중 회차, 차트 6개, 주의 항목, 불러오기 실패
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './mock'

const point = (i: number) => ({
  at: new Date(2026, 11, 9, 10, 0, i * 10).toISOString(),
  requestsPerSec: i,
  errorsPerSec: 0,
  avgResponseMs: 30 + i,
  heapUsedMb: 200 + i,
  cpuPercent: 10 + i,
  dbActive: 2,
})

const data = (patch: Record<string, unknown> = {}) => ({
  sampledAt: new Date(2026, 11, 9, 10, 1).toISOString(),
  uptimeSeconds: 7500,
  current: {
    heapUsedMb: 210,
    heapMaxMb: 1000,
    cpuPercent: 12,
    dbActive: 2,
    dbPending: 0,
    dbMax: 10,
    gradingPending: 3,
    sandboxRunning: 0,
    scoringQueueUp: true,
    ...patch,
  },
  live: { sessions: 2, serverVisionSessions: 1 },
  history: [0, 1, 2, 3, 4, 5].map(point),
})

async function setup(page: Page, reply: { status: number; json: unknown }) {
  await mockApi(page)
  await page.route(
    (url) => url.pathname === '/api/admin/monitoring',
    (route) => route.fulfill(reply),
  )
}

test('정상이면 상태 배지와 진행 중 회차, 차트 6개를 보여 준다', async ({ page }) => {
  await setup(page, { status: 200, json: data() })
  await page.goto('/console/monitoring')
  await expect(page.getByRole('status', { name: '서버 상태' })).toHaveText('정상')
  await expect(page.getByText('켜진 지 2시간 5분')).toBeVisible()
  for (const name of ['요청 수', '오류 응답(5xx)', '평균 응답 시간', 'CPU', '힙 메모리', 'DB 연결 사용']) {
    await expect(page.getByRole('region', { name })).toBeVisible()
  }
  await expect(page.getByText('연결됨')).toBeVisible()
})

test('채점 큐가 끊기면 확인 필요로 바뀐다', async ({ page }) => {
  await setup(page, { status: 200, json: data({ scoringQueueUp: false }) })
  await page.goto('/console/monitoring')
  await expect(page.getByRole('status', { name: '서버 상태' })).toHaveText('확인 필요')
  await expect(page.getByText('연결 끊김')).toBeVisible()
})

test('관리자 메뉴에서 서버 현황으로 이동할 수 있다', async ({ page }) => {
  await setup(page, { status: 200, json: data() })
  await page.goto('/console/sessions')
  await page.getByRole('link', { name: '서버 현황' }).first().click()
  await expect(page).toHaveURL(/\/console\/monitoring$/)
})

test('불러오기에 실패하면 오류 안내를 보여 준다', async ({ page }) => {
  await setup(page, { status: 500, json: { message: '서버 오류' } })
  await page.goto('/console/monitoring')
  await expect(page.getByRole('button', { name: /다시/ })).toBeVisible()
})
