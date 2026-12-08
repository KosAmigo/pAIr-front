// 과제별 최고점 랭킹: 랭킹 화면의 "과제별 최고점" 탭에서 과제를 골라 이번 시즌 최고점 순위를 보고, 리포트에서 바로 들어온다.
// @shot 은 .shots/task-ranking/ 에 스크린샷을 남긴다(저장소에는 올리지 않는다).
import { expect, test, type Page } from '@playwright/test'
import type { AuthUser } from '../src/auth/auth'
import type { RankingPage, Report, TaskRankingPage } from '../src/api'
import { mockApi } from './mock'

const USER: AuthUser = {
  id: 7,
  email: 'user@example.test',
  name: '응시자',
  role: 'USER',
  companyId: null,
  companyName: null,
  emailVerified: true,
  passwordChangeRequired: false,
  nickname: '코딩왕',
  rankingPublic: true,
}
const SEASON: RankingPage['season'] = { id: 1, startsAt: '2026-11-29T15:00:00Z', endsAt: '2026-12-20T15:00:00Z' }
const TASKS = [
  { id: 'order-deadlock', type: 'dev', title: '주문 처리 장애 원인 분석', minutes: 60, status: 'OPEN', people: 20, averageScore: 61.2 },
  { id: 'pricing-plan', type: 'biz', title: '신규 저가 요금제 출시 기획안', minutes: 60, status: 'OPEN', people: 9, averageScore: 70.1 },
]

const taskPage = (taskId: string, me: TaskRankingPage['me']): TaskRankingPage => ({
  taskId,
  title: TASKS.find((t) => t.id === taskId)!.title,
  season: SEASON,
  participants: 4,
  me,
  entries:
    taskId === 'order-deadlock'
      ? [
          { rank: 1, nickname: '새벽코딩', best: 96, reviews: 2, achievedAt: '2026-11-30T05:00:00Z', me: false },
          { rank: 2, nickname: '코딩왕', best: 92, reviews: 1, achievedAt: '2026-11-30T04:00:00Z', me: true },
          { rank: 2, nickname: '버그사냥꾼', best: 92, reviews: 0, achievedAt: '2026-11-30T03:00:00Z', me: false },
          { rank: 4, nickname: 'javaholic', best: 71.5, reviews: 0, achievedAt: '2026-11-30T02:00:00Z', me: false },
        ]
      : [],
  page: 0,
  size: 50,
  totalElements: 4,
  totalPages: 1,
})

async function setup(
  page: Page,
  me: TaskRankingPage['me'] = {
    best: 92,
    attempts: 3,
    reviews: 1,
    achievedAt: '2026-11-30T04:00:00Z',
    rankingPublic: true,
    rank: 2,
    topPercent: 50,
  },
) {
  await mockApi(page, USER)
  await page.route('**/api/credits', (route) => route.fulfill({ json: { balance: 100 } }))
  await page.route(
    (url) => url.pathname === '/api/rankings',
    (route) =>
      route.fulfill({ json: { season: SEASON, population: 0, me: null, entries: [], page: 0, size: 50, totalElements: 0, totalPages: 0 } }),
  )
  await page.route(
    (url) => url.pathname === '/api/tasks',
    (route) => route.fulfill({ json: TASKS }),
  )
  const asked: string[] = []
  await page.route(
    (url) => /^\/api\/tasks\/[^/]+\/ranking$/.test(url.pathname),
    (route) => {
      const id = new URL(route.request().url()).pathname.split('/')[3]
      asked.push(id)
      return route.fulfill({ json: taskPage(id, id === 'order-deadlock' ? me : null) })
    },
  )
  return { asked }
}

test('과제별 탭에서 과제를 골라 최고점 순위와 내 기록을 본다', async ({ page }) => {
  const { asked } = await setup(page)
  await page.goto('/ranking')
  await page.getByRole('tab', { name: '과제별 최고점' }).click()
  await expect(page).toHaveURL(/tab=task/)

  const mine = page.locator('section').filter({ has: page.getByRole('heading', { name: '이 과제 내 기록' }) })
  await expect(mine).toContainText('92점')
  await expect(mine).toContainText('2위 / 4명')
  await expect(mine).toContainText('상위 50%')
  await expect(mine).toContainText('3회 (복기 1)')
  // 동점은 공동 순위
  await expect(page.getByRole('row', { name: /버그사냥꾼/ })).toContainText('2')
  await expect(page.locator('tr[aria-current="true"]')).toContainText('코딩왕')

  await page.getByRole('combobox', { name: '과제 고르기' }).click()
  await page.getByRole('option', { name: '신규 저가 요금제 출시 기획안' }).click()
  await expect(page).toHaveURL(/task=pricing-plan/)
  await expect(page.getByText('이번 시즌에 이 과제를 푼 기록이 없습니다.')).toBeVisible()
  expect(asked).toEqual(expect.arrayContaining(['order-deadlock', 'pricing-plan']))
})

test('리포트의 "과제 랭킹" 버튼은 그 과제 탭으로 바로 간다', async ({ page }) => {
  await setup(page)
  const report = {
    version: 2,
    total: 92,
    max: 100,
    attemptId: '101',
    taskId: 'order-deadlock',
    taskTitle: '주문 처리 장애 원인 분석',
    taskType: 'dev',
    assistant: 'gpt-5-mini',
    judgeModel: 'claude',
    startedAt: '2026-11-30T03:00:00Z',
    submittedAt: '2026-11-30T03:45:00Z',
    durationSec: 2700,
    chatTurns: 2,
    firstValidMinutes: null,
    items: [],
    notes: [],
    tokens: {},
    transcript: [],
  } as unknown as Report
  await page.route(
    (url) => url.pathname === '/api/attempts/101/report',
    (route) => route.fulfill({ json: { status: 'DONE', error: null, report } }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts/101/rating',
    (route) => route.fulfill({ json: { status: 'RETAKE', placementNeeded: 5 } }),
  )
  await page.goto('/report/101')
  await page.getByRole('link', { name: '과제 랭킹' }).click()
  await expect(page).toHaveURL(/\/ranking\?tab=task&task=order-deadlock$/)
  await expect(page.getByRole('heading', { name: '주문 처리 장애 원인 분석 순위' })).toBeVisible()
})

test('비공개면 목록에 없다는 안내와 마이페이지 링크', async ({ page }) => {
  await setup(page, {
    best: 80,
    attempts: 1,
    reviews: 0,
    achievedAt: '2026-11-30T04:00:00Z',
    rankingPublic: false,
    rank: null,
    topPercent: 75,
  })
  await page.goto('/ranking?tab=task&task=order-deadlock')
  const mine = page.locator('section').filter({ has: page.getByRole('heading', { name: '이 과제 내 기록' }) })
  await expect(mine).toContainText('80점')
  await expect(mine).not.toContainText('위 /')
  await expect(mine.getByRole('link', { name: '마이페이지에서 공개하기' })).toBeVisible()
})

test('@shot 과제별 랭킹 스크린샷', async ({ page }, info) => {
  await setup(page)
  await page.goto('/ranking?tab=task&task=order-deadlock')
  await expect(page.locator('tr[aria-current="true"]')).toBeVisible()
  await page.screenshot({ path: `.shots/task-ranking/${info.project.name}.png`, fullPage: true })
})
