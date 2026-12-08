// 감독 중단 구간 사진 열람 모달: 목록 불러오기, 채널 바꾸기, 더 불러오기, 실패 뒤 다시 시도.
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './mock'

const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  'base64',
)

async function setup(page: Page, failFirstWebcam = false) {
  await mockApi(page)
  const calls: string[] = []
  let webcamCalls = 0
  const session = {
    id: 7,
    companyId: 1,
    title: '11월 신입 코딩 시험',
    startsAt: '2026-11-20T01:00:00Z',
    endsAt: '2026-11-20T03:00:00Z',
    proctoring: true,
    phase: 'ENDED',
    taskIds: [],
    participants: 1,
    entered: 1,
    submitted: 1,
    canceledAt: null,
    unreviewedEvents: 1,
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
  const event = {
    id: 5,
    participantId: 21,
    type: 'SUPERVISION_PAUSED',
    source: 'PC_CAM',
    startedAt: '2026-11-20T01:30:00Z',
    durationMs: 5000,
    confidence: 0.9,
    detail: null,
    snapshot: null,
    snapshotBytes: 0,
    review: null,
    reviewNote: null,
    reviewedBy: null,
    reviewedAt: null,
  }
  await page.route(
    (url) => url.pathname.startsWith('/api/console/sessions/7'),
    async (route) => {
      const req = route.request()
      const u = new URL(req.url())
      const path = u.pathname.replace('/api/console/sessions/7', '')
      calls.push(`${req.method()} ${path}${u.search}`)
      const json = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) })
      if (path === '') return json({ session, serverNow: '2026-11-21T00:00:00Z', closedAt: null, participants: [participant] })
      if (path === '/participants/21/events') return json([event])
      if (path === '/clips') return json({ '5': 3 })
      // 이벤트 카드 썸네일이 증거 구간 사진 목록을 읽는다 (배열이 아니라 { frames } 객체)
      if (path === '/events/5/clip') return json({ eventId: 5, frames: [] })
      if (path === '/retention')
        return json({
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
          extensionsUsed: 0,
          maxExtensions: 2,
          extensionDays: 7,
          canExtend: true,
          history: [],
        })
      if (path === '/participants/21/stream/frame') return route.fulfill({ status: 200, contentType: 'image/jpeg', body: JPEG })
      if (path === '/participants/21/stream') {
        const channel = u.searchParams.get('channel')
        if (channel === 'phone') return json({ frames: [{ t: '2026-11-20T01:30:09Z', n: 1 }], next: null })
        if (u.searchParams.get('from')) return json({ frames: [{ t: '2026-11-20T01:30:02Z', n: 2 }], next: null })
        webcamCalls += 1
        if (failFirstWebcam && webcamCalls === 1)
          return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: '서버 오류' }) })
        return json({ frames: [{ t: '2026-11-20T01:30:00Z', n: 1 }], next: '2026-11-20T01:30:02Z' })
      }
      return json([])
    },
  )
  await page.goto('/console/sessions/7/attempts/21')
  await page.getByRole('button', { name: /이 구간 사진 보기/ }).click()
  return { calls }
}

test('웹캠 사진을 받고, 더 불러오고, 채널을 바꾼다', async ({ page }) => {
  await setup(page)
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText(/^1\/1\+$/)).toBeVisible()
  await dialog.getByRole('button', { name: /다음 구간 더 불러오기/ }).click()
  await expect(dialog.getByText(/^1\/2$/)).toBeVisible()
  await dialog.getByRole('tab', { name: '휴대폰' }).click()
  await expect(dialog.getByText(/^1\/1$/)).toBeVisible()
  await dialog.getByRole('tab', { name: '웹캠' }).click()
  await expect(dialog.getByText(/^1\/1\+$/)).toBeVisible()
})

test('목록을 못 받으면 오류가 보이고 다시 시도하면 받아진다', async ({ page }) => {
  await setup(page, true)
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('서버 오류')).toBeVisible()
  await dialog.getByRole('button', { name: /다시/ }).click()
  await expect(dialog.getByText(/^1\/1\+$/)).toBeVisible()
})
