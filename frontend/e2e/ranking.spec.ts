// MMR 랭킹 화면: 상단 메뉴에서 들어가 내 기록(MMR·티어·상위 %)과 공개 동의자 순위를 본다.
// @shot 은 .shots/ranking/ 에 스크린샷을 남긴다(저장소에는 올리지 않는다).
import { expect, test, type Page } from '@playwright/test'
import type { AuthUser } from '../src/auth/auth'
import type { RankingMe, RankingPage } from '../src/api'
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

const page = (me: RankingMe | null, pageNo = 0): RankingPage => ({
  season: { id: 1, startsAt: '2026-11-29T15:00:00Z', endsAt: '2026-12-20T15:00:00Z' },
  population: 24,
  me,
  entries:
    pageNo === 0
      ? [
          { rank: 1, nickname: 'demo07', tier: 'DIAMOND', status: 'RANKED', mmr: 1688, ratedCount: 11, me: false },
          { rank: 2, nickname: 'demo21', tier: 'PLATINUM', status: 'RANKED', mmr: 1640, ratedCount: 9, me: false },
          { rank: 3, nickname: '코딩왕', tier: 'PLATINUM', status: 'RANKED', mmr: 1612, ratedCount: 7, me: true },
          { rank: 4, nickname: 'demo33', tier: null, status: 'PLACEMENT', mmr: 1580, ratedCount: 3, me: false },
          { rank: 5, nickname: 'demo02', tier: null, status: 'INACTIVE', mmr: 1555, ratedCount: 8, me: false },
        ]
      : [{ rank: 51, nickname: 'demo50', tier: 'BRONZE', status: 'RANKED', mmr: 1402, ratedCount: 6, me: false }],
  page: pageNo,
  size: 50,
  totalElements: 51,
  totalPages: 2,
  tierRewards: { CHALLENGER: 300, MASTER: 200, DIAMOND: 150, PLATINUM: 100, GOLD: 70, SILVER: 50, BRONZE: 30 },
})

async function setup(p: Page, me: RankingMe | null = ME) {
  await mockApi(p, USER)
  await p.route('**/api/credits', (route) => route.fulfill({ json: { balance: 100 } }))
  const asked: number[] = []
  await p.route(
    (url) => url.pathname === '/api/rankings',
    (route) => {
      const n = Number(new URL(route.request().url()).searchParams.get('page') ?? 0)
      asked.push(n)
      return route.fulfill({ json: page(me, n) })
    },
  )
  return { asked }
}

test('상단 메뉴의 랭킹에서 내 기록과 순위를 본다', async ({ page: p }) => {
  const { asked } = await setup(p)
  await p.goto('/tasks')
  await p.getByRole('link', { name: '랭킹', exact: true }).click()
  await expect(p).toHaveURL(/\/ranking$/)
  await expect(p.getByText('시즌 1 · 12.20까지')).toBeVisible()

  const mine = p.locator('section').filter({ has: p.getByRole('heading', { name: '내 기록' }) })
  await expect(mine.getByText('1,612')).toBeVisible()
  await expect(mine.getByText('플래티넘', { exact: true })).toBeVisible()
  await expect(mine.getByText('상위 12.5%')).toBeVisible()
  await expect(mine.getByText('3위')).toBeVisible()
  // 지금 티어로 시즌을 마치면 받을 보상과 보상표
  await expect(mine.getByText('이대로 시즌이 끝나면 플래티넘 보상 100 크레딧을 받습니다.')).toBeVisible()
  await expect(p.getByText(/시즌 보상.*챌린저 300.*마스터 200/)).toBeVisible()

  const myRow = p.locator('tr[aria-current="true"]')
  await expect(myRow).toContainText('코딩왕')
  await expect(p.getByRole('row', { name: /demo33/ })).toContainText('배치 중')
  await expect(p.getByRole('row', { name: /demo02/ })).toContainText('시즌 미참여')

  await p.getByRole('button', { name: '다음' }).click()
  await expect(p.getByRole('row', { name: /demo50/ })).toContainText('브론즈')
  expect(asked).toContain(1)
})

test('비공개·배치 중이면 이유와 마이페이지 링크를 보여 준다', async ({ page: p }) => {
  await setup(p, { ...ME, rankingPublic: false, rank: null, ratedCount: 3, status: 'PLACEMENT', tier: null, topPercent: null })
  await p.goto('/ranking')
  const mine = p.locator('section').filter({ has: p.getByRole('heading', { name: '내 기록' }) })
  await expect(mine.getByText('배치 중')).toBeVisible()
  await expect(mine.getByText('과제를 2개 더 처음 풀면')).toBeVisible()
  await expect(mine.getByRole('link', { name: '마이페이지에서 공개하기' })).toHaveAttribute('href', '/mypage')
})

test('아직 기록이 없으면 과제로 안내한다', async ({ page: p }) => {
  await setup(p, { ...ME, mmr: null, ratedCount: 0, status: 'NONE', tier: null, topPercent: null, rank: null })
  await p.goto('/ranking')
  await expect(p.getByText('아직 MMR에 반영된 응시가 없습니다')).toBeVisible()
  await expect(p.getByRole('link', { name: '과제 풀러 가기' })).toHaveAttribute('href', '/tasks')
})

test('@shot 랭킹 화면 스크린샷', async ({ page: p }, info) => {
  await setup(p)
  await p.goto('/ranking')
  await expect(p.locator('tr[aria-current="true"]')).toBeVisible()
  await p.screenshot({ path: `.shots/ranking/${info.project.name}.png`, fullPage: true })
})
