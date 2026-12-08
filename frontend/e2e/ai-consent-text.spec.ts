// 입장 화면의 AI 대화 동의: 국외 이전 고지 항목이 들어 있고, 펼쳐도 문구가 상자 밖으로 넘치지 않는다.
// @shot 은 .shots/ai-consent-text/ 에 스크린샷을 남긴다(저장소에는 올리지 않는다).
import { expect, test } from '@playwright/test'
import { mockApi } from './mock'

const INVITE = 'C'.repeat(43)
const entry = {
  sessionTitle: '동의 문구 회차',
  companyName: '테스트 기업',
  name: '김응시',
  email: 'kim@example.test',
  startsAt: '2099-01-01T01:00:00Z',
  endsAt: '2099-01-01T03:00:00Z',
  serverNow: new Date().toISOString(),
  phase: 'UPCOMING',
  proctoring: false,
  consented: false,
  startedAt: null,
  submittedAt: null,
  taskIds: [],
  attempts: {},
  tasks: [],
  linkExpired: false,
  serverVision: false,
  serverVisionReady: false,
  consentVersionRequired: 'v2',
}

async function openAiConsent(page: import('@playwright/test').Page) {
  await mockApi(page)
  await page.route(
    (url) => url.pathname === `/api/entry/${INVITE}`,
    (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(entry) }),
  )
  await page.route(
    (url) => url.pathname.startsWith(`/api/entry/${INVITE}/`),
    (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  )
  await page.goto(`/entry?invite=${INVITE}`)
  await page.getByRole('button', { name: /맞습니다/ }).click()
  await page.getByRole('button', { name: '[필수] AI 대화 기록 평가 활용 동의 내용 보기' }).click()
}

test('AI 대화 동의에 국외 이전 업체·국가·항목·시기·보유 기간이 들어 있다', async ({ page }) => {
  await openAiConsent(page)
  const body = page.getByText('2. 국외 이전.')
  await expect(body).toContainText('미국')
  await expect(body).toContainText('OpenAI')
  await expect(body).toContainText('Anthropic')
  await expect(page.getByText('3. 전송 항목.')).toContainText('제출한 코드')
  await expect(page.getByText('4. 시기와 방법.')).toContainText('시험 중')
  await expect(page.getByText('5. 보유 기간.')).toContainText('1년')
})

test('@shot AI 대화 동의를 펼쳐도 문구가 넘치지 않는다', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openAiConsent(page)
  const p = page.getByText('2. 국외 이전.')
  await expect(p).toBeVisible()
  const overflow = await p.evaluate((el) => el.scrollWidth > el.clientWidth + 1)
  expect(overflow).toBe(false)
  const box = await p.boundingBox()
  expect(box!.x + box!.width).toBeLessThanOrEqual(1280)
  await page.screenshot({ path: `.shots/ai-consent-text/${info.project.name}-1280.png`, fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: `.shots/ai-consent-text/${info.project.name}-390.png`, fullPage: true })
})
