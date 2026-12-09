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
  framesPerSec: 20 + i,
  aiTokensPerMin: 100 * i,
})

const exam = (patch: Record<string, unknown> = {}) => ({
  vision: { state: 'READY', gpuName: 'RTX 4090', uptimeSeconds: 600, costUsd: 0.12, activeParticipants: 7 },
  autoSubmit: { closedSessions: 2, submitted: 12, failed: 0, retryingSessions: 0, avgLagMs: 2000, maxLagMs: 4000 },
  frames: { sent: 9000, failed: 0, dropped: 9, droppedPercent: 0.1, sendAvgMs: 3.2, sendMaxMs: 40 },
  ...patch,
})

const OK_HEALTH = [
  { label: '메모리', level: 'OK', detail: '힙 21% 사용' },
  { label: 'CPU', level: 'OK', detail: '12% 사용' },
  { label: 'DB 연결', level: 'OK', detail: '2/10 사용' },
  { label: '채점 대기', level: 'OK', detail: '3건' },
  { label: '채점 큐', level: 'OK', detail: '연결됨' },
  { label: '추론 서버', level: 'OK', detail: '준비됨' },
]

const data = (patch: Record<string, unknown> = {}, examPatch: Record<string, unknown> = {}, health: unknown[] = OK_HEALTH) => ({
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
  exam: exam(examPatch),
  ai: {
    calls: 12,
    errors: 1,
    tokensIn: 5000,
    tokensOut: 2000,
    avgMs: 1500,
    costUsd: 0.42,
    unpricedTokens: 0,
    byProvider: [{ provider: 'chat', calls: 12, tokens: 7000 }],
  },
  health,
  history: [0, 1, 2, 3, 4, 5].map(point),
})

const requested: string[] = []

async function setup(page: Page, reply: { status: number; json: unknown }) {
  await mockApi(page)
  await page.route(
    (url) => url.pathname === '/api/admin/monitoring',
    (route) => {
      requested.push(new URL(route.request().url()).searchParams.get('range') ?? '')
      return route.fulfill(reply)
    },
  )
}

test('정상이면 상태 배지와 진행 중 회차, 차트 6개를 보여 준다', async ({ page }) => {
  await setup(page, { status: 200, json: data() })
  await page.goto('/console/monitoring')
  await expect(page.getByRole('status', { name: '서버 상태' })).toHaveText('정상')
  await expect(page.getByText('켜진 지 2시간 5분')).toBeVisible()
  for (const name of [
    '요청 수',
    '오류 응답(5xx)',
    '평균 응답 시간',
    '감독 사진 전달',
    'CPU',
    '힙 메모리',
    'DB 연결 사용',
    'AI 토큰 사용',
  ]) {
    await expect(page.getByRole('region', { name })).toBeVisible()
  }
  await expect(page.getByText('연결됨')).toBeVisible()
})

test('채점 큐가 끊기면 확인 필요로 바뀐다', async ({ page }) => {
  await setup(page, {
    status: 200,
    json: data({ scoringQueueUp: false }, {}, [
      ...OK_HEALTH.filter((h) => h.label !== '채점 큐'),
      { label: '채점 큐', level: 'ALERT', detail: '연결 끊김' },
    ]),
  })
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

test('실전 시험 패널: 추론 서버, 자동 제출 지연, 감독 사진 값을 보여 준다', async ({ page }) => {
  await setup(page, { status: 200, json: data() })
  await page.goto('/console/monitoring')
  const vision = page.getByRole('region', { name: '추론 서버' })
  await expect(vision.getByText('RTX 4090')).toBeVisible()
  await expect(vision.getByText('7명')).toBeVisible()
  await expect(vision.getByText('$0.12')).toBeVisible()
  const submit = page.getByRole('region', { name: '자동 제출' })
  await expect(submit.getByText('2.0초 / 4.0초')).toBeVisible()
  await expect(submit.getByText('12명')).toBeVisible()
  const frames = page.getByRole('region', { name: /감독 사진 \(/ })
  await expect(frames.getByText('9,000장')).toBeVisible()
  await expect(frames.getByText('9장 (0.1%)')).toBeVisible()
})

test('서버 추론 회차가 진행 중인데 추론 서버가 꺼져 있으면 확인 필요', async ({ page }) => {
  await setup(page, {
    status: 200,
    json: data({}, { vision: { state: 'OFF', gpuName: null, uptimeSeconds: 0, costUsd: null, activeParticipants: 0 } }, [
      ...OK_HEALTH.filter((h) => h.label !== '추론 서버'),
      { label: '추론 서버', level: 'ALERT', detail: '꺼짐' },
    ]),
  })
  await page.goto('/console/monitoring')
  await expect(page.getByRole('status', { name: '서버 상태' })).toHaveText('확인 필요')
})

test('AI 사용량 패널: 호출, 실패, 토큰, 추정 비용, 용도별을 보여 준다', async ({ page }) => {
  await setup(page, { status: 200, json: data() })
  await page.goto('/console/monitoring')
  const ai = page.getByRole('region', { name: '호출과 토큰' })
  await expect(ai).toContainText('12회')
  await expect(ai).toContainText('5,000 / 2,000')
  await expect(ai).toContainText('$0.42')
  await expect(page.getByRole('region', { name: '용도별' })).toContainText('chat')
})

test('그래프 구간을 10분 30분 1시간 24시간으로 바꾸면 그 구간으로 다시 불러온다', async ({ page }) => {
  requested.length = 0
  await setup(page, { status: 200, json: data() })
  await page.goto('/console/monitoring')
  const group = page.getByRole('group', { name: '그래프 구간' })
  await expect(group.getByRole('button', { name: '10분' })).toHaveAttribute('aria-pressed', 'true')
  expect(requested).toContain('10m')
  await group.getByRole('button', { name: '24시간' }).click()
  await expect(group.getByRole('button', { name: '24시간' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('5분 평균으로 묶어 보여 줍니다')).toBeVisible()
  await expect(page.getByRole('region', { name: '요청 수' }).getByText('24시간 전')).toBeVisible()
  expect(requested).toContain('24h')
  await group.getByRole('button', { name: '30분' }).click()
  expect(requested).toContain('30m')
})

test('마지막 갱신 시각을 보여 주고 10초 뒤 다시 불러온다', async ({ page }) => {
  requested.length = 0
  await setup(page, { status: 200, json: data() })
  await page.goto('/console/monitoring')
  await expect(page.getByText(/마지막 갱신 \d+시 \d+분 \d+초/)).toBeVisible()
  const before = requested.length
  await expect.poll(() => requested.length, { timeout: 15_000 }).toBeGreaterThan(before)
})

test('그래프에 마우스를 올리면 그 시각의 값과 건수를 보여 준다', async ({ page }) => {
  await setup(page, { status: 200, json: data() })
  await page.goto('/console/monitoring')
  const chart = page.getByRole('region', { name: '요청 수' })
  const svg = chart.getByRole('img')
  await svg.scrollIntoViewIfNeeded()
  const box = (await svg.boundingBox())!
  await page.mouse.move(box.x + box.width - 1, box.y + box.height / 2)
  const tip = chart.getByRole('tooltip')
  await expect(tip).toContainText('요청 수 5/초')
  await expect(tip).toContainText('요청 약 50건 (10초 동안)')
  await page.mouse.move(box.x + 1, box.y + box.height / 2)
  await expect(tip).toContainText('요청 약 0건')
  await page.mouse.move(0, 0)
  await expect(tip).toHaveCount(0)
})
