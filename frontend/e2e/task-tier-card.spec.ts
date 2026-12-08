// 과제 화면 맨 위: 추천 카드(왼쪽 약 60%)와 내 티어 카드(오른쪽 약 40%)가 나란히 나온다.
import { expect, test, type Page } from '@playwright/test'
import type { RankingMe, RankingPage } from '../src/api'
import { mockApi } from './mock'

const USER = {
  id: 7,
  email: 'user@example.test',
  name: '응시자',
  role: 'USER' as const,
  companyId: null,
  companyName: null,
  emailVerified: true,
}
const TASKS = [{ id: 'order-deadlock', type: 'dev', title: '주문 처리 장애 원인 분석', minutes: 60, status: 'OPEN' }]
const ME: RankingMe = {
  nickname: '코딩왕',
  rankingPublic: true,
  mmr: 1612,
  ratedCount: 7,
  placementNeeded: 5,
  seasonRatedCount: 2,
  status: 'RANKED',
  tier: 'PLATINUM',
  topPercent: 12.5,
  rank: 3,
}
const ranking = (me: RankingMe | null): RankingPage => ({
  season: { id: 1, startsAt: '2026-11-29T15:00:00Z', endsAt: '2099-12-20T15:00:00Z' },
  population: 24,
  me,
  entries: [],
  page: 0,
  size: 50,
  totalElements: 0,
  totalPages: 0,
})

async function setup(page: Page, me: RankingMe | null | 'error') {
  await mockApi(page, USER)
  await page.route(
    (url) => url.pathname === '/api/credits',
    (route) => route.fulfill({ json: { balance: 100 } }),
  )
  await page.route(
    (url) => url.pathname === '/api/recommendations/tasks',
    (route) => route.fulfill({ json: [] }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts',
    (route) => route.fulfill({ json: [] }),
  )
  await page.route(
    (url) => url.pathname === '/api/rankings',
    (route) => (me === 'error' ? route.fulfill({ status: 500, json: { message: '오류' } }) : route.fulfill({ json: ranking(me) })),
  )
  await page.route(
    (url) => url.pathname === '/api/tasks' || url.pathname.startsWith('/api/tasks/'),
    (route) => {
      const path = new URL(route.request().url()).pathname
      if (path === '/api/tasks') return route.fulfill({ json: TASKS })
      return route.fulfill({
        json: { ...TASKS[0], description: ['설명'], requirements: [], notes: [], followUps: [], openFile: 'Main.java', editableFile: null },
      })
    },
  )
}

test('넓은 화면에서 추천 카드와 내 티어 카드가 한 줄에 6대 4로 나란히 선다', async ({ page }) => {
  await setup(page, ME)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/tasks')
  const rec = page.getByRole('region', { name: '추천 과제' })
  const tier = page.getByRole('region', { name: '내 티어' })
  await expect(rec).toBeVisible()
  await expect(tier).toContainText('플래티넘')
  await expect(tier).toContainText('1,612')
  await expect(tier).toContainText('상위 12.5%')
  await expect(tier).toContainText('시즌 종료까지')
  const a = (await rec.boundingBox())!
  const b = (await tier.boundingBox())!
  expect(Math.abs(a.y - b.y)).toBeLessThan(2)
  expect(Math.abs(a.height - b.height)).toBeLessThan(2)
  expect(b.x).toBeGreaterThan(a.x + a.width)
  expect(a.width / (a.width + b.width)).toBeGreaterThan(0.55)
  expect(a.width / (a.width + b.width)).toBeLessThan(0.65)
  await expect(rec.getByRole('link', { name: /지금 도전하기/ })).toBeVisible()
  await tier.getByRole('link', { name: /랭킹 보기/ }).click()
  await expect(page).toHaveURL(/\/ranking$/)
})

test('좁은 화면에서는 위아래로 쌓인다', async ({ page }) => {
  await setup(page, ME)
  await page.setViewportSize({ width: 900, height: 900 })
  await page.goto('/tasks')
  const a = (await page.getByRole('region', { name: '추천 과제' }).boundingBox())!
  const b = (await page.getByRole('region', { name: '내 티어' }).boundingBox())!
  expect(b.y).toBeGreaterThan(a.y + a.height - 1)
})

test('티어가 없으면 첫 과제 안내를, 배치 중이면 진행을 보여 준다', async ({ page }) => {
  await setup(page, null)
  await page.goto('/tasks')
  await expect(page.getByRole('region', { name: '내 티어' })).toContainText('첫 과제를 풀면 티어가 정해져요')
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await setup(page, { ...ME, ratedCount: 2, tier: null, status: 'PLACEMENT' })
  await page.reload()
  const tier = page.getByRole('region', { name: '내 티어' })
  await expect(tier).toContainText('배치 중')
  await expect(tier.getByRole('progressbar', { name: '배치 진행' })).toHaveAttribute('aria-valuenow', '40')
})

test('최고 티어는 표시를 달고, 랭킹을 못 받으면 카드만 빠진다', async ({ page }) => {
  await setup(page, { ...ME, tier: 'CHALLENGER', topPercent: 1 })
  await page.goto('/tasks')
  await expect(page.getByRole('region', { name: '내 티어' })).toContainText('최고 티어예요')
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await setup(page, 'error')
  await page.reload()
  await expect(page.getByRole('region', { name: '추천 과제' })).toBeVisible()
  await expect(page.getByRole('region', { name: '내 티어' })).toHaveCount(0)
  // 티어 칸이 비면 추천 카드가 한 줄 전체를 쓴다
  const box = (await page.getByRole('region', { name: '추천 과제' }).boundingBox())!
  expect(box.width).toBeGreaterThan(1100)
})

test('검색 중에는 추천과 내 티어가 함께 감춰진다', async ({ page }) => {
  await setup(page, ME)
  await page.goto('/tasks')
  await expect(page.getByRole('region', { name: '내 티어' })).toBeVisible()
  await page.getByRole('searchbox').fill('주문')
  await expect(page.getByRole('region', { name: '내 티어' })).toHaveCount(0)
})
