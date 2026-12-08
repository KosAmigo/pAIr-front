// 지난 시즌 보기: 랭킹 화면의 시즌 고르기에서 끝난 시즌을 고르면 그 시즌 최종 순위(종합)와 과제별 최고점(그 시즌)을 본다.
// 끝난 시즌이 없으면 언제부터 볼 수 있는지 안내한다. @shot 은 .shots/season-results/ 에 스크린샷을 남긴다.
import { expect, test, type Page } from '@playwright/test'
import type { AuthUser } from '../src/auth/auth'
import type { RankingPage, SeasonRankingPage, SeasonSummary, TaskRankingPage } from '../src/api'
import { mockApi } from './mock'

// 시즌 날짜는 브라우저 시간대로 그려진다. 시즌 경계(…T15:00:00Z)는 한국 시각으로 자정이라 시간대를 고정하지 않으면 CI(UTC)에서 하루 앞서 보인다.
test.use({ timezoneId: 'Asia/Seoul' })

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
const NOW: RankingPage['season'] = { id: 2, startsAt: '2026-12-20T15:00:00Z', endsAt: '2027-01-10T15:00:00Z' }
const PAST: SeasonSummary[] = [{ id: 1, startsAt: '2026-11-29T15:00:00Z', endsAt: '2026-12-20T15:00:00Z', participants: 48 }]

const seasonPage: SeasonRankingPage = {
  season: { id: 1, startsAt: PAST[0].startsAt, endsAt: PAST[0].endsAt },
  participants: 31,
  me: { mmr: 1642, tier: 'PLATINUM', rank: 4, ratedCount: 9, rewardCredits: 100 },
  entries: [
    { rank: 1, nickname: '새벽코딩', tier: 'DIAMOND', mmr: 1721, ratedCount: 12, me: false },
    { rank: 4, nickname: '코딩왕', tier: 'PLATINUM', mmr: 1642, ratedCount: 9, me: true },
  ],
  page: 0,
  size: 50,
  totalElements: 31,
  totalPages: 1,
}

async function setup(page: Page, past: SeasonSummary[] = PAST) {
  await mockApi(page, USER)
  await page.route('**/api/credits', (route) => route.fulfill({ json: { balance: 100 } }))
  await page.route(
    (url) => url.pathname === '/api/rankings',
    (route) =>
      route.fulfill({ json: { season: NOW, population: 0, me: null, entries: [], page: 0, size: 50, totalElements: 0, totalPages: 0 } }),
  )
  await page.route(
    (url) => url.pathname === '/api/rankings/seasons',
    (route) => route.fulfill({ json: past }),
  )
  await page.route(
    (url) => url.pathname === '/api/rankings/seasons/1',
    (route) => route.fulfill({ json: seasonPage }),
  )
  await page.route(
    (url) => url.pathname === '/api/tasks',
    (route) =>
      route.fulfill({
        json: [
          {
            id: 'order-deadlock',
            type: 'dev',
            title: '주문 처리 장애 원인 분석',
            minutes: 60,
            status: 'OPEN',
            people: 3,
            averageScore: 70,
          },
        ],
      }),
  )
  const taskSeasons: (string | null)[] = []
  await page.route(
    (url) => url.pathname === '/api/tasks/order-deadlock/ranking',
    (route) => {
      taskSeasons.push(new URL(route.request().url()).searchParams.get('season'))
      const body: TaskRankingPage = {
        taskId: 'order-deadlock',
        title: '주문 처리 장애 원인 분석',
        season: NOW,
        participants: 0,
        me: null,
        entries: [],
        page: 0,
        size: 50,
        totalElements: 0,
        totalPages: 0,
      }
      return route.fulfill({ json: body })
    },
  )
  return { taskSeasons }
}

test('시즌 고르기에서 지난 시즌을 고르면 최종 순위와 내 결과를 본다', async ({ page }) => {
  await setup(page)
  await page.goto('/ranking')
  await page.getByRole('combobox', { name: '시즌 고르기' }).click()
  await page.getByRole('option', { name: /시즌 1/ }).click()
  await expect(page).toHaveURL(/season=1/)

  const mine = page.locator('section').filter({ has: page.getByRole('heading', { name: '시즌 1 내 결과' }) })
  await expect(mine).toContainText('1,642')
  await expect(mine).toContainText('플래티넘')
  await expect(mine).toContainText('4위 / 31명')
  await expect(mine).toContainText('100 크레딧')
  await expect(page.getByRole('heading', { name: '시즌 1 최종 순위' })).toBeVisible()
  await expect(page.locator('tr[aria-current="true"]')).toContainText('코딩왕')
})

test('과제별 탭도 고른 시즌으로 묻는다', async ({ page }) => {
  const { taskSeasons } = await setup(page)
  await page.goto('/ranking?tab=task&task=order-deadlock&season=1')
  await expect(page.getByText('시즌 1에 이 과제를 푼 기록이 없습니다.')).toBeVisible()
  expect(taskSeasons).toContain('1')

  await page.getByRole('combobox', { name: '시즌 고르기' }).click()
  await page.getByRole('option', { name: /이번 시즌/ }).click()
  await expect(page).not.toHaveURL(/season=/)
  await expect(page.getByText('이번 시즌에 이 과제를 푼 기록이 없습니다.')).toBeVisible()
})

test('끝난 시즌이 없으면 언제부터 볼 수 있는지 안내한다', async ({ page }) => {
  await setup(page, [])
  await page.goto('/ranking')
  await expect(page.getByText('지난 시즌 결과는 시즌이 끝나면(1.11부터) 볼 수 있습니다.')).toBeVisible()
  await expect(page.getByRole('combobox', { name: '시즌 고르기' })).toHaveCount(0)
})

test('@shot 지난 시즌 스크린샷', async ({ page }, info) => {
  await setup(page)
  await page.goto('/ranking?season=1')
  await expect(page.locator('tr[aria-current="true"]')).toBeVisible()
  await page.screenshot({ path: `.shots/season-results/${info.project.name}.png`, fullPage: true })
})
