// 회차 만들기의 과제 고르기: 트랙(개발/비개발) → 시간 폴더(60·40·20분, 기타) → 과제.
// 검색은 폴더와 상관없이 전체에서 찾고, 고른 과제는 검색창 아래에 고른 순서대로 쌓이며 합계 시간을 보여 준다.
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './mock'
import type { AuthUser } from '../src/auth/auth'

const manager: AuthUser = {
  id: 2,
  email: 'manager@example.test',
  name: '매니저',
  role: 'MANAGER',
  companyId: 1,
  companyName: '회사',
  emailVerified: true,
  passwordChangeRequired: false,
}

const live = (id: string, title: string, track: 'DEV' | 'BIZ', minutes: number) => ({
  id,
  type: track === 'DEV' ? 'dev' : 'biz',
  track,
  title,
  minutes,
  usage: 'LIVE',
  parentId: null,
  status: 'OPEN',
  publishedAt: null,
  updatedAt: null,
})
const TASKS = [
  live('L1', '결제 장애 원인 분석', 'DEV', 60),
  live('L2', '재고 차감 동시성 문제', 'DEV', 60),
  live('L3', '쿠폰 중복 할인 계산', 'DEV', 40),
  live('L4', '교육 행사 좌석 현황 조회', 'DEV', 20),
  live('L5', '로그 파서 경계값 수정', 'DEV', 30),
  live('L6', '환불 정책 개정안 작성', 'BIZ', 60),
  live('L7', '월간 매출 보고서 오류 찾기', 'BIZ', 20),
  { ...live('S1', '자가진단 전용 과제', 'DEV', 60), usage: 'SELF' }, // 회차에는 실전 과제만
]

async function setup(page: Page) {
  await mockApi(page, manager)
  const posted: unknown[] = []
  await page.route(
    (url) => url.pathname === '/api/credits',
    (route) => route.fulfill({ json: { balance: 0 } }),
  )
  await page.route(
    (url) => url.pathname === '/api/console/tasks',
    (route) => route.fulfill({ json: TASKS }),
  )
  await page.route(
    (url) => url.pathname === '/api/console/sessions',
    (route) => {
      if (route.request().method() !== 'POST') return route.fulfill({ json: [] })
      posted.push(route.request().postDataJSON())
      return route.fulfill({ json: { id: 9 } })
    },
  )
  await page.goto('/console/sessions/new')
  await expect(page.getByRole('heading', { name: '회차 만들기' })).toBeVisible()
  return { posted }
}

const folder = (page: Page, name: RegExp) => page.getByRole('button', { name })

test('개발 트랙의 60분 폴더가 먼저 열리고, 트랙과 폴더를 바꿔 가며 고른다', async ({ page }) => {
  await setup(page)
  const tracks = page.getByRole('radiogroup', { name: '트랙' })
  await expect(tracks.getByRole('radio', { name: /개발 5/ })).toHaveAttribute('aria-checked', 'true')
  await expect(tracks.getByRole('radio', { name: /비개발 2/ })).toHaveAttribute('aria-checked', 'false')

  // 폴더: 60·40·20분과 기타 시간(30분 과제). 자가진단 과제는 없다
  await expect(folder(page, /60분 2개/)).toHaveAttribute('aria-expanded', 'true')
  await expect(folder(page, /40분 1개/)).toHaveAttribute('aria-expanded', 'false')
  await expect(folder(page, /기타 시간 1개/)).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /자가진단 전용 과제/ })).toHaveCount(0)

  await page.getByRole('checkbox', { name: /결제 장애 원인 분석/ }).click()
  await folder(page, /20분 1개/).click() // 다른 폴더를 열면 앞 폴더는 닫힌다
  await expect(folder(page, /60분 2개 · 1개 고름/)).toHaveAttribute('aria-expanded', 'false')
  await page.getByRole('checkbox', { name: /교육 행사 좌석 현황 조회/ }).click()

  const picked = page.getByRole('region', { name: '고른 과제' })
  await expect(picked.getByRole('listitem')).toHaveText([/1결제 장애 원인 분석 · 60분/, /2교육 행사 좌석 현황 조회 · 20분/])
  await expect(picked).toContainText('고른 과제 2/10 · 합계 80분 (60분 넘음)')

  // 비개발로 바꿔도 고른 과제는 그대로
  await tracks.getByRole('radio', { name: /비개발/ }).click()
  await expect(folder(page, /60분 1개/)).toHaveAttribute('aria-expanded', 'true')
  await expect(picked.getByRole('listitem')).toHaveCount(2)
})

test('검색은 모든 트랙·시간에서 찾아 위치를 보여 주고, 칩에서 뺄 수 있다', async ({ page }) => {
  await setup(page)
  await page.getByRole('textbox', { name: '과제 검색' }).fill('보고서')
  await expect(page.getByRole('status').filter({ hasText: '검색 결과 1개' })).toBeVisible()
  await expect(page.getByRole('radiogroup', { name: '트랙' })).toHaveCount(0)
  const hit = page.getByRole('checkbox', { name: /월간 매출 보고서 오류 찾기/ })
  await expect(hit).toContainText('비개발 › 20분')
  await hit.click()

  await page.getByRole('textbox', { name: '과제 검색' }).fill('재고')
  await page.getByRole('checkbox', { name: /재고 차감 동시성 문제/ }).click()
  await page.getByRole('textbox', { name: '과제 검색' }).fill('없는 과제')
  await expect(page.getByText('맞는 과제가 없습니다.')).toBeVisible()

  const picked = page.getByRole('region', { name: '고른 과제' })
  await expect(picked).toContainText('합계 80분')
  await picked.getByRole('button', { name: '월간 매출 보고서 오류 찾기 빼기' }).click()
  await expect(picked.getByRole('listitem')).toHaveText([/1재고 차감 동시성 문제 · 60분/])
  await expect(picked).toContainText('합계 60분 (60분 회차에 맞음)')
})

test('고른 순서대로 회차를 만든다', async ({ page }) => {
  const { posted } = await setup(page)
  await folder(page, /40분/).click()
  await page.getByRole('checkbox', { name: /쿠폰 중복 할인 계산/ }).click()
  await folder(page, /기타 시간/).click()
  await page.getByRole('checkbox', { name: /로그 파서 경계값 수정/ }).click()
  await page.getByLabel('회차 이름').fill('폴더 시험')
  await page.getByRole('button', { name: '회차 만들기' }).click()
  await expect.poll(() => posted.length).toBe(1)
  expect(posted[0]).toMatchObject({ title: '폴더 시험', taskIds: ['L3', 'L5'] })
})
