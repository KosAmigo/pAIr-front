// 자가진단 리포트의 MMR 변화 카드: 반영되면 전후 MMR·기대 대비 실제 점수, 재응시·복기면 반영 안 된 이유,
// MMR 대상이 아니면(실전 등) 카드가 없다. @shot 은 .shots/report-mmr/ 에 스크린샷을 남긴다(저장소에는 올리지 않는다).
import { expect, test, type Page } from '@playwright/test'
import type { AuthUser } from '../src/auth/auth'
import type { AttemptRating, Report } from '../src/api'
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
  startedAt: '2026-11-30T03:00:00Z',
  submittedAt: '2026-11-30T03:45:00Z',
  durationSec: 2700,
  chatTurns: 4,
  firstValidMinutes: 20,
  items: [{ key: 'problem', name: '문제 분해력', max: 100, score: 80, checks: [] }] as unknown as Report['items'],
  notes: [],
  tokens: {},
  transcript: [],
  // 띄어쓰기 없는 긴 테스트 이름도 칸 안에서 줄을 바꾼다
  hiddenTests: [{ name: 'OrderServiceConcurrencyTest_concurrentCancelAndPayDoesNotDeadlockUnderLoad', passed: true }],
}

const APPLIED: AttemptRating = {
  status: 'APPLIED',
  score: 80,
  expected: 60,
  before: 1500,
  after: 1524,
  delta: 24,
  k: 120,
  placementCount: 1,
  placementNeeded: 5,
  seasonId: 1,
}

async function setup(page: Page, rating: AttemptRating) {
  await mockApi(page, USER)
  await page.route('**/api/credits', (route) => route.fulfill({ json: { balance: 100 } }))
  await page.route(
    (url) => url.pathname === '/api/attempts/101/report',
    (route) => route.fulfill({ json: { status: 'DONE', error: null, report: REPORT } }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts/101/rating',
    (route) => route.fulfill({ json: rating }),
  )
}

test('반영된 첫 응시는 전후 MMR과 기대 대비 실제 점수를 보여 준다', async ({ page }) => {
  await setup(page, APPLIED)
  await page.goto('/report/101')
  const card = page.locator('section').filter({ has: page.getByRole('heading', { name: 'MMR 변화' }) })
  await expect(card).toContainText('1,500')
  await expect(card).toContainText('1,524')
  await expect(card).toContainText('+24')
  await expect(card).toContainText('기대 점수는 60점, 실제 점수는 80점')
  await expect(card).toContainText('기대보다 20점 높아 MMR이 올랐습니다.')
  await expect(card).toContainText('배치 중 1/5')
  await expect(card.getByRole('link', { name: /랭킹에서 내 위치 보기/ })).toHaveAttribute('href', '/ranking')
})

test('내려간 경우와 배치가 끝난 경우', async ({ page }) => {
  await setup(page, { ...APPLIED, score: 50, expected: 64.2, after: 1490, delta: -10, placementCount: 8, k: 60 })
  await page.goto('/report/101')
  const card = page.locator('section').filter({ has: page.getByRole('heading', { name: 'MMR 변화' }) })
  await expect(card).toContainText('-10')
  await expect(card).toContainText('기대보다 14.2점 낮아 MMR이 내려갔습니다.')
  await expect(card).not.toContainText('배치 중')
})

test('재응시·복기는 반영되지 않은 이유를, MMR 대상이 아니면 카드를 보여 주지 않는다', async ({ page }) => {
  await setup(page, { ...APPLIED, status: 'RETAKE' })
  await page.goto('/report/101')
  await expect(page.getByText('같은 과제를 다시 푼 응시라 MMR에는 반영되지 않습니다.')).toBeVisible()

  await page.unroute((url) => url.pathname === '/api/attempts/101/rating')
  await page.route(
    (url) => url.pathname === '/api/attempts/101/rating',
    (route) => route.fulfill({ json: { ...APPLIED, status: 'NOT_RATED' } }),
  )
  await page.reload()
  await expect(page.getByText('주문 처리 장애 원인 분석').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'MMR 변화' })).toHaveCount(0)
})

test('자가진단 리포트는 숨은 테스트 이름 대신 통과 개수 요약만 보인다', async ({ page }) => {
  await setup(page, APPLIED)
  await page.goto('/report/101')
  await expect(page.getByTestId('hidden-summary')).toContainText('숨은 테스트 케이스')
  await expect(page.getByText('OrderServiceConcurrencyTest_concurrentCancelAndPayDoesNotDeadlockUnderLoad')).toHaveCount(0)
})

test('@shot 리포트 MMR 카드 스크린샷', async ({ page }, info) => {
  await setup(page, APPLIED)
  await page.goto('/report/101')
  await expect(page.getByText('+24')).toBeVisible()
  await page.screenshot({ path: `.shots/report-mmr/${info.project.name}.png`, fullPage: true })
})

test('출력 비교형 과제는 숨은 테스트 케이스 결과로, 테스트형은 숨은 테스트 결과로 제목이 나온다', async ({ page }) => {
  await setup(page, APPLIED)
  await page.route(
    (url) => url.pathname === '/api/attempts/101/report',
    (route) =>
      route.fulfill({
        json: {
          status: 'DONE',
          error: null,
          report: {
            ...REPORT,
            hiddenTests: [
              { name: 'required_1', passed: true },
              { name: 'optional_1', passed: false },
            ],
          },
        },
      }),
  )
  await page.goto('/report/101')
  await expect(page.getByRole('heading', { name: '숨은 테스트 케이스 결과' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '숨은 테스트 결과' })).toHaveCount(0)
})
