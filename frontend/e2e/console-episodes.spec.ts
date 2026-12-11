// 실전 회차 실시간 탭: 봐야 할 순서(위험 순) 정렬, 판단 대기 구간, 증거 사진 열기, 감독 기록의 구간 판단(버튼·키보드).
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './mock'

const NOW = Date.parse('2026-12-11T01:30:00Z')
const iso = (msFromNow: number) => new Date(NOW + msFromNow).toISOString()

const person = (id: number, name: string) => ({
  id,
  name,
  email: `${id}@example.test`,
  inviteStatus: 'SENT',
  inviteError: null,
  invitedAt: '2026-12-10T00:00:00Z',
  remindedAt: null,
  enteredAt: '2026-12-11T01:00:30Z',
  startedAt: '2026-12-11T01:01:00Z',
  submittedAt: null,
  attempts: {},
  linkExpired: false,
})

const event = (id: number, participantId: number, type: string, source: string, at: number, durationMs: number) => ({
  id,
  participantId,
  type,
  source,
  startedAt: iso(at),
  durationMs,
  confidence: null,
  detail: null,
  snapshot: source === 'BROWSER' ? null : 'ok',
  snapshotBytes: 0,
  review: null as string | null,
  reviewNote: null,
  reviewedBy: null,
  reviewedAt: null,
})

async function setup(page: Page, bulkDeployed = true) {
  await page.clock.setFixedTime(NOW)
  await mockApi(page)
  const reviews: { eventIds: number[]; review: string | null }[] = []
  const single: number[] = []
  const session = {
    id: 9,
    companyId: 1,
    title: '12월 실전',
    startsAt: '2026-12-11T01:00:00Z',
    endsAt: '2026-12-11T03:00:00Z',
    proctoring: true,
    phase: 'LIVE',
    taskIds: [],
    participants: 3,
    entered: 3,
    submitted: 0,
    canceledAt: null,
    unreviewedEvents: 3,
    createdAt: '2026-12-01T00:00:00Z',
  }
  // 가 (등록 1번): 10분 전 짧은 고개 돌림 하나 → 판단 대기 1구간
  // 나 (등록 2번): 3분 전 얼굴 없음 + 바로 이어진 탭 이동 + 고개 돌림 → 알림 구간 1개
  // 다 (등록 3번): 이벤트 없음
  const events = [
    event(1, 31, 'HEAD_TURN', 'PC_CAM', -600_000, 2000),
    event(2, 32, 'NO_FACE', 'PC_CAM', -180_000, 4000),
    event(3, 32, 'TAB_HIDDEN', 'BROWSER', -177_000, 1500),
    event(4, 32, 'HEAD_TURN', 'PC_CAM', -172_000, 2000),
  ]
  await page.route(
    (url) => url.pathname.startsWith('/api/console/sessions/9'),
    async (route) => {
      const req = route.request()
      const path = new URL(req.url()).pathname.replace('/api/console/sessions/9', '')
      const json = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) })
      if (path === '')
        return json({
          session,
          serverNow: iso(0),
          closedAt: null,
          participants: [person(31, '가응시'), person(32, '나응시'), person(33, '다응시')],
        })
      if (path === '/events') return json(events)
      if (path.startsWith('/participants/') && path.endsWith('/events')) {
        const pid = Number(path.split('/')[2])
        return json(events.filter((e) => e.participantId === pid))
      }
      if (path === '/events/review' && !bulkDeployed) return route.fulfill({ status: 404, body: '' })
      const one = /^\/events\/(\d+)\/review$/.exec(path)
      if (one) {
        const e = events.find((x) => x.id === Number(one[1]))
        single.push(Number(one[1]))
        if (e) e.review = JSON.parse(req.postData() ?? '{}').review
        return json({ ...e, reviewedBy: 1, reviewedAt: iso(0) })
      }
      if (path === '/events/review' && req.method() === 'PUT') {
        const body = JSON.parse(req.postData() ?? '{}') as { eventIds: number[]; review: string | null }
        reviews.push(body)
        const changed = events.filter((e) => body.eventIds.includes(e.id) && e.source !== 'BROWSER')
        changed.forEach((e) => (e.review = body.review))
        return json(changed.map((e) => ({ ...e, reviewedBy: 1, reviewedAt: iso(0) })))
      }
      if (/^\/events\/\d+\/clip$/.test(path)) return json({ eventId: Number(path.split('/')[2]), frames: [] })
      if (path === '/clips') return json({})
      return json([])
    },
  )
  await page.goto('/console/sessions/9?tab=live')
  return { reviews, single }
}

const names = (page: Page) => page.locator('tbody tr td:first-child').allTextContents()

test('실시간 표는 알림 구간 → 판단 대기 순으로 정렬되고, 등록 순으로 되돌릴 수 있다', async ({ page }) => {
  await setup(page)
  await expect(page.getByText('대기 1구간')).toHaveCount(2)
  // 감독 칸 하나에 판단 대기와 이벤트 수가 함께 보인다 (빨간 점 칸은 없다)
  await expect(page.getByRole('columnheader')).toHaveText(['이름', '상태', '입장', '시작', '감독', '제출'])
  await expect(page.getByText('이벤트 3건')).toBeVisible()
  await expect.poll(() => names(page)).toEqual(['나응시', '가응시', '다응시'])
  await page.getByRole('button', { name: '위험 순' }).click()
  await expect.poll(() => names(page)).toEqual(['가응시', '나응시', '다응시'])
})

test('판단 칸의 증거 버튼은 실시간 영상 대신 마지막 카메라 이벤트의 증거 사진을 연다', async ({ page }) => {
  await setup(page)
  await page.getByRole('button', { name: '나응시 증거 사진 보기' }).click()
  await expect(page.getByRole('dialog')).toContainText('나응시')
  await expect(page.getByRole('dialog', { name: /감독 기록/ })).toHaveCount(0) // 행 클릭(서랍 열기)으로 번지지 않는다
})

test('감독 기록에서 구간을 한 번에 판단한다 (버튼, 그리고 키보드 J·1)', async ({ page }) => {
  const { reviews } = await setup(page)
  await page.getByRole('cell', { name: '나응시' }).click()
  const drawer = page.getByRole('dialog', { name: '나응시 감독 기록' })
  await expect(drawer.getByText('구간 안 이벤트 3건')).toBeVisible()
  await drawer.getByRole('button', { name: '구간 부정 의심' }).click()
  await expect.poll(() => reviews.at(-1)).toEqual({ eventIds: [2, 4], review: 'SUSPECT' })
  await expect(drawer.getByRole('button', { name: '구간 부정 의심' })).toHaveAttribute('aria-pressed', 'true')

  await page.keyboard.press('j')
  await page.keyboard.press('1')
  await expect.poll(() => reviews.at(-1)).toEqual({ eventIds: [2, 4], review: 'OK' })
})

test('구간 판정 API 가 없는 서버면 한 건씩 저장한다', async ({ page }) => {
  const { single } = await setup(page, false)
  await page.getByRole('cell', { name: '나응시' }).click()
  const drawer = page.getByRole('dialog', { name: '나응시 감독 기록' })
  await drawer.getByRole('button', { name: '구간 문제 없음' }).click()
  await expect.poll(() => [...single].sort()).toEqual([2, 4])
  await expect(drawer.getByRole('button', { name: '구간 문제 없음' })).toHaveAttribute('aria-pressed', 'true')
  await expect(drawer.getByText('판단을 저장하지 못했습니다')).toHaveCount(0)
})
