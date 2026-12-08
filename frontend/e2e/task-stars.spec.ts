// 과제 별점: 과제 카드의 평균 별점(별점 3개 미만이면 "모으는 중"), 누르면 점수 구간 5개별 평균 팝업, 리포트에서 별점 주기.
import { expect, test, type Page } from '@playwright/test'
import type { AuthUser } from '../src/auth/auth'
import type { Report, TaskStarDetail, TaskStarState } from '../src/api'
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

const task = (id: string, title: string, over: Record<string, unknown> = {}) => ({
  id,
  type: 'dev',
  title,
  minutes: 40,
  description: ['설명'],
  requirements: [],
  notes: [],
  followUps: [],
  openFile: 'A.java',
  editableFile: null,
  status: 'OPEN',
  people: 10,
  averageScore: 70,
  ...over,
})

const DETAIL: TaskStarDetail = {
  count: 5,
  average: 3.0,
  buckets: [
    { from: 0, to: 19, count: 1, average: 1.0 },
    { from: 20, to: 39, count: 2, average: 2.5 },
    { from: 40, to: 59, count: 0, average: null },
    { from: 60, to: 79, count: 0, average: null },
    { from: 80, to: 100, count: 2, average: 4.5 },
  ],
}

async function setupTasks(page: Page) {
  await mockApi(page, USER)
  const list = [
    { ...task('rated', '별점 많은 과제'), averageStars: 4.3, starCount: 12 },
    { ...task('few', '별점 적은 과제'), averageStars: null, starCount: 2 },
    { ...task('none', '별점 없는 과제'), averageStars: null, starCount: 0 },
  ]
  await page.route('**/api/credits', (route) => route.fulfill({ json: { balance: 30 } }))
  await page.route(
    (url) => url.pathname === '/api/tasks',
    (route) => route.fulfill({ json: list }),
  )
  await page.route(
    (url) => /^\/api\/tasks\/[^/]+$/.test(url.pathname),
    (route) => {
      const id = new URL(route.request().url()).pathname.split('/').pop()
      return route.fulfill({ json: task(id!, list.find((t) => t.id === id)?.title ?? id!) })
    },
  )
  await page.route(
    (url) => url.pathname === '/api/recommendations/tasks',
    (route) => route.fulfill({ json: [] }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts',
    (route) => route.fulfill({ json: [] }),
  )
}

test('과제 카드에는 평균 별점만 보이고, 누르면 점수 구간별 평균 별점이 팝업으로 뜬다', async ({ page }) => {
  await setupTasks(page)
  let asked: string | null = null
  await page.route(
    (url) => /\/api\/tasks\/[^/]+\/stars$/.test(url.pathname),
    (route) => {
      asked = new URL(route.request().url()).pathname
      return route.fulfill({ json: DETAIL })
    },
  )
  await page.goto('/tasks')

  const rated = page.getByRole('button', { name: '별점 많은 과제 평균 별점 4.3점, 자세히 보기' }).first()
  await expect(rated).toContainText('4.3')
  await expect(page.getByRole('button', { name: '별점 적은 과제 별점 모으는 중, 자세히 보기' })).toBeVisible()
  await expect(page.getByRole('button', { name: /별점 없는 과제 .*자세히 보기/ })).toHaveCount(0)

  await rated.click()
  const dialog = page.getByRole('dialog', { name: '별점 많은 과제' })
  await expect(dialog).toBeVisible()
  expect(asked).toBe('/api/tasks/rated/stars')
  await expect(dialog).toContainText('3.0')
  await expect(dialog).toContainText('별점 5개')
  const rows = dialog.getByRole('list', { name: '점수 구간별 평균 별점' }).getByRole('listitem')
  await expect(rows).toHaveCount(5)
  await expect(rows.nth(0)).toHaveAccessibleName('80~100점: 평균 별점 4.5점, 2명')
  await expect(rows.nth(2)).toHaveAccessibleName('40~59점: 별점 없음')
  await expect(rows.nth(4)).toHaveAccessibleName('0~19점: 평균 별점 1점, 1명')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})

const REPORT: Report = {
  version: 2,
  total: 80,
  max: 100,
  attemptId: '101',
  taskId: 'order-deadlock',
  taskTitle: '주문 처리 장애 원인 분석',
  taskType: 'dev',
  assistant: 'gpt-5-mini',
  judgeModel: 'claude-sonnet-5-5',
  startedAt: '2026-12-02T03:00:00Z',
  submittedAt: '2026-12-02T03:45:00Z',
  durationSec: 2700,
  chatTurns: 4,
  firstValidMinutes: 20,
  items: [{ key: 'control', name: 'AI 통제력', max: 100, score: 80, checks: [] }] as unknown as Report['items'],
  notes: [],
  tokens: {},
  transcript: [],
}

async function setupReport(page: Page, state: TaskStarState) {
  await mockApi(page, USER)
  const posted: unknown[] = []
  let current = state
  await page.route('**/api/credits', (route) => route.fulfill({ json: { balance: 30 } }))
  await page.route(
    (url) => url.pathname === '/api/attempts/101/report',
    (route) => route.fulfill({ json: { status: 'DONE', error: null, report: REPORT } }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts/101/rating',
    (route) => route.fulfill({ json: { status: 'NOT_RATED' } }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts/101/stars',
    (route) => {
      if (route.request().method() === 'POST') {
        posted.push(route.request().postDataJSON())
        current = { status: 'RATABLE', myStars: (route.request().postDataJSON() as { stars: number }).stars }
      }
      return route.fulfill({ json: current })
    },
  )
  return posted
}

test('리포트에서 별을 누르면 저장하고, 다른 별을 눌러 고칠 수 있다', async ({ page }) => {
  const posted = await setupReport(page, { status: 'RATABLE', myStars: null })
  await page.goto('/report/101')
  const group = page.getByRole('radiogroup', { name: '과제 별점' })
  await expect(group).toBeVisible()
  await expect(group.getByRole('radio', { checked: true })).toHaveCount(0)

  await group.getByRole('radio', { name: '4점' }).click()
  await expect(group.getByRole('radio', { name: '4점' })).toBeChecked()
  await expect(page.getByText('별점 4점을 남겼습니다')).toBeVisible()
  await group.getByRole('radio', { name: '2점' }).click()
  await expect(group.getByRole('radio', { name: '2점' })).toBeChecked()
  expect(posted).toEqual([{ stars: 4 }, { stars: 2 }])
})

test('별점 대상이 아닌 응시(복기 분기·실전 등)에는 별점 카드가 없다', async ({ page }) => {
  await setupReport(page, { status: 'NOT_ELIGIBLE', myStars: null })
  await page.goto('/report/101')
  await expect(page.getByText('주문 처리 장애 원인 분석').first()).toBeVisible()
  await expect(page.getByRole('radiogroup', { name: '과제 별점' })).toHaveCount(0)
})
