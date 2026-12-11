// MMR 추천 과제: 대시보드 오른쪽 위 카드(이어서 풀기·처음 도전·다시 도전)와 과제 화면 RECOMMENDED 무대가 추천 1순위를 쓴다.
// 추천을 못 받으면 대시보드는 안내만, 과제 화면은 예전처럼 첫 공개 과제를 띄운다.
import { expect, test, type Page } from '@playwright/test'
import type { TaskRecommendation } from '../src/api'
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
const TASKS = [
  { id: 'order-deadlock', type: 'dev', title: '주문 처리 장애 원인 분석', minutes: 60, status: 'OPEN' },
  { id: 'coupon-calc', type: 'dev', title: '쿠폰 할인 중복 계산 오류', minutes: 45, status: 'OPEN' },
]
const RECS: TaskRecommendation[] = [
  {
    taskId: 'order-deadlock',
    title: '주문 처리 장애 원인 분석',
    track: 'dev',
    minutes: 60,
    reason: 'RESUME',
    expectedScore: 58.2,
    averageScore: 61.5,
    people: 12,
    attemptId: 'a-77',
    bestScore: null,
  },
  {
    taskId: 'coupon-calc',
    title: '쿠폰 할인 중복 계산 오류',
    track: 'dev',
    minutes: 45,
    reason: 'NEW',
    expectedScore: 61.6,
    averageScore: 64.3,
    people: 1048,
    attemptId: null,
    bestScore: null,
  },
]

async function setup(page: Page, recs: TaskRecommendation[] | 'error') {
  await mockApi(page, USER)
  const starts: string[] = []
  await page.route(
    (url) => url.pathname === '/api/credits',
    (route) => route.fulfill({ json: { balance: 100 } }),
  )
  await page.route(
    (url) => url.pathname === '/api/recommendations/tasks',
    (route) => (recs === 'error' ? route.fulfill({ status: 500, json: { message: '오류' } }) : route.fulfill({ json: recs })),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts',
    (route) => {
      if (route.request().method() !== 'POST') return route.fulfill({ json: [] })
      starts.push(route.request().postDataJSON().taskId)
      return route.fulfill({ json: { attemptId: 'a-new' } })
    },
  )
  await page.route(
    (url) => url.pathname === '/api/tasks' || url.pathname.startsWith('/api/tasks/'),
    (route) => {
      const path = new URL(route.request().url()).pathname
      if (path === '/api/tasks') return route.fulfill({ json: TASKS })
      const t = TASKS.find((x) => path.endsWith(x.id)) ?? TASKS[0]
      return route.fulfill({
        json: {
          ...t,
          description: [`${t.title} 설명`],
          requirements: [],
          notes: [],
          followUps: [],
          openFile: 'Main.java',
          editableFile: null,
        },
      })
    },
  )
  return { starts }
}

test('대시보드 오른쪽 위에 추천 과제를 보여 주고, 풀던 과제는 이어서·새 과제는 바로 응시를 만든다', async ({ page }) => {
  const { starts } = await setup(page, RECS)
  await page.goto('/dashboard')
  const box = page.getByRole('region', { name: '추천 과제' })
  await expect(box).toBeVisible()
  await expect(box).not.toContainText('준비 중')
  await expect(box.getByRole('listitem')).toHaveCount(2)
  await expect(box.getByRole('listitem').nth(0)).toContainText('이어서 풀기')
  await expect(box.getByRole('listitem').nth(1)).toContainText('처음 도전')
  await expect(box).toContainText('예상 62점 · 평균 64.3점 · 1,048명이 풀었어요 · 45분')
  await expect(box.getByRole('link', { name: '주문 처리 장애 원인 분석 이어서 풀기' })).toHaveAttribute('href', '/exam/a-77')

  await box.getByRole('link', { name: '쿠폰 할인 중복 계산 오류 도전' }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^확인, .*크레딧 사용$/ })
    .click() // 시작 전 크레딧 확인
  await expect(page).toHaveURL(/\/exam\/a-new$/)
  expect(starts).toEqual(['coupon-calc'])
})

test('다 풀었으면 다시 도전에 내 최고점을, 추천을 못 받으면 안내만 보여 준다', async ({ page }) => {
  await setup(page, [{ ...RECS[1], reason: 'RETRY', bestScore: 40 }])
  await page.goto('/dashboard')
  const box = page.getByRole('region', { name: '추천 과제' })
  await expect(box).toContainText('다시 도전')
  await expect(box).toContainText('내 최고 40점')

  await setup(page, 'error')
  await page.goto('/dashboard')
  await expect(page.getByText('지금 추천할 과제가 없습니다.')).toBeVisible()
})

test('과제 화면 RECOMMENDED 무대는 추천 1순위 과제, 추천이 없으면 첫 공개 과제', async ({ page }) => {
  await setup(page, [RECS[1]])
  await page.goto('/tasks')
  const stage = page.getByRole('region', { name: '추천 과제' })
  await expect(stage).toContainText('쿠폰 할인 중복')

  await setup(page, 'error')
  await page.goto('/tasks')
  await expect(page.getByRole('region', { name: '추천 과제' })).toContainText('주문 처리 장애')
})
