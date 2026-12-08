// 서버 추론 회차의 감독 이벤트를 출처별 탭(전체·브라우저·웹캠·휴대폰 캠)으로 나눠 본다. 끈 회차는 탭 없이 그대로.
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './mock'

const ev = (id: number, type: string, source: string, extra: Record<string, unknown> = {}) => ({
  id,
  participantId: 21,
  type,
  source,
  startedAt: `2026-11-20T01:${10 + id}:00Z`,
  durationMs: 1000,
  confidence: 0.9,
  detail: null,
  snapshot: null,
  snapshotBytes: null,
  review: null,
  reviewNote: null,
  reviewedBy: null,
  reviewedAt: null,
  ...extra,
})
const EVENTS = [
  ev(1, 'TAB_HIDDEN', 'BROWSER'),
  ev(2, 'PASTE', 'BROWSER'),
  ev(3, 'NO_FACE', 'PC_CAM'),
  ev(4, 'MULTI_FACE', 'PC_CAM', { review: 'OK' }),
  ev(5, 'PHONE', 'PHONE_CAM'),
  ev(6, 'SUPERVISION_PAUSED', 'SERVER'),
]

async function open(page: Page, serverVision: boolean, events = serverVision ? EVENTS : EVENTS.slice(0, 2)) {
  await mockApi(page)
  const session = {
    id: 7,
    companyId: 1,
    title: '11월 신입 코딩 시험',
    startsAt: '2026-11-20T01:00:00Z',
    endsAt: '2026-11-20T03:00:00Z',
    proctoring: true,
    serverVision,
    phase: 'ENDED',
    taskIds: [],
    participants: 1,
    entered: 1,
    submitted: 1,
    canceledAt: null,
    unreviewedEvents: 3,
    createdAt: '2026-11-01T00:00:00Z',
  }
  const participant = {
    id: 21,
    name: '김응시',
    email: 'kim@example.test',
    inviteStatus: 'SENT',
    inviteError: null,
    invitedAt: '2026-11-19T00:00:00Z',
    remindedAt: null,
    enteredAt: '2026-11-20T01:00:30Z',
    startedAt: '2026-11-20T01:01:00Z',
    submittedAt: '2026-11-20T02:30:00Z',
    attempts: {},
    linkExpired: false,
  }
  await page.route(
    (url) => url.pathname.startsWith('/api/console/sessions/7'),
    (route) => {
      const path = new URL(route.request().url()).pathname.replace('/api/console/sessions/7', '')
      const json = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) })
      if (path === '') return json({ session, serverNow: '2026-11-21T00:00:00Z', closedAt: null, participants: [participant] })
      if (path === '/participants/21/events') return json(events)
      if (path === '/clips') return json({})
      if (path === '/retention')
        return json({
          expiresAt: '2026-12-30T00:00:00Z',
          extensionsUsed: 0,
          maxExtensions: 2,
          extensionDays: 7,
          canExtend: true,
          history: [],
        })
      return json([])
    },
  )
  await page.goto('/console/sessions/7/attempts/21')
}

test('서버 추론 회차: 탭마다 개수·미확인 수를 보여 주고 전환하면 그 출처만 보인다', async ({ page }) => {
  await open(page, true)
  const tabs = page.getByRole('tablist', { name: '이벤트 출처' })
  await expect(tabs.getByRole('tab')).toHaveCount(4)
  await expect(tabs.getByRole('tab', { name: /^전체 6/ })).toHaveAttribute('aria-selected', 'true')
  await expect(tabs.getByRole('tab', { name: /^브라우저 2/ })).toBeVisible()
  await expect(tabs.getByRole('tab', { name: /^웹캠 2 1 건 미확인/ })).toBeVisible()
  await expect(tabs.getByRole('tab', { name: /^휴대폰 캠 1 1 건 미확인/ })).toBeVisible()

  const panel = page.getByRole('tabpanel')
  await expect(panel.getByRole('listitem')).toHaveCount(6)
  await tabs.getByRole('tab', { name: /^웹캠/ }).click()
  await expect(panel.getByRole('listitem')).toHaveCount(2)
  await tabs.getByRole('tab', { name: /^휴대폰 캠/ }).click()
  await expect(panel.getByRole('listitem')).toHaveCount(1)
  await tabs.getByRole('tab', { name: /^브라우저/ }).click()
  await expect(panel.getByRole('listitem')).toHaveCount(2)
  // 감독 중단(SERVER)은 전체에서만 보인다
  await tabs.getByRole('tab', { name: /^전체/ }).click()
  await expect(panel.getByText('감독 중단', { exact: false }).first()).toBeVisible()
})

test('탭 안에서 미확인 거르기를 함께 쓰고, 방향키로 탭을 옮긴다', async ({ page }) => {
  await open(page, true)
  const tabs = page.getByRole('tablist', { name: '이벤트 출처' })
  await tabs.getByRole('tab', { name: /^웹캠/ }).click()
  await page.getByRole('radio', { name: /^미확인 1/ }).click()
  await expect(page.getByRole('tabpanel').getByRole('listitem')).toHaveCount(1)

  await tabs.getByRole('tab', { name: /^웹캠/ }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(tabs.getByRole('tab', { name: /^휴대폰 캠/ })).toHaveAttribute('aria-selected', 'true')
  await expect(tabs.getByRole('tab', { name: /^휴대폰 캠/ })).toBeFocused()
  await page.keyboard.press('End')
  await expect(tabs.getByRole('tab', { name: /^휴대폰 캠/ })).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Home')
  await expect(tabs.getByRole('tab', { name: /^전체/ })).toHaveAttribute('aria-selected', 'true')
})

test('개수가 바뀌어도 탭 폭이 같다', async ({ page }) => {
  await open(page, true)
  const tab = page.getByRole('tab', { name: /^웹캠/ })
  const before = (await tab.boundingBox())?.width
  await page.getByRole('tab', { name: /^웹캠/ }).click()
  await page.getByRole('radio', { name: /^미확인/ }).click()
  expect((await tab.boundingBox())?.width).toBe(before)
})

test('서버 추론을 끈 회차는 탭 없이 브라우저 이벤트만 보여 준다', async ({ page }) => {
  await open(page, false)
  await expect(page.getByRole('radiogroup', { name: '이벤트 거르기' })).toBeVisible()
  await expect(page.getByRole('tablist', { name: '이벤트 출처' })).toHaveCount(0)
  await expect(page.getByRole('tabpanel')).toHaveCount(0)
})
