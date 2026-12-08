// 콘솔 상단바 알림 종: 배지, 패널 열기·닫기, 읽음 처리 뒤 이동, 모두 읽음, 빈 목록·실패 화면
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './mock'

const MANAGER = {
  id: 4,
  email: 'mgr@example.test',
  name: '김매니저',
  role: 'MANAGER' as const,
  companyId: 7,
  companyName: '가나다기업',
  emailVerified: true,
  passwordChangeRequired: false,
}
const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString()

type N = { id: number; type: string; title: string; body: string; link: string | null; createdAt: string; readAt: string | null }
const note = (id: number, o: Partial<N> = {}): N => ({
  id,
  type: 'VISION_SERVER_READY',
  title: 'AI 감독 서버 준비 완료',
  body: `'백엔드 실전 ${id}' 회차의 AI 카메라 감독 서버가 준비되었습니다.`,
  link: `/console/sessions/${id}`,
  createdAt: ago(3),
  readAt: null,
  ...o,
})

/** 서버 메모리 흉내: 목록을 돌려주고 읽음 요청을 반영한다. mockApi 뒤에 등록해 /api/notifications 만 가로챈다 */
async function mockNotifications(page: Page, items: N[], opts: { fail?: boolean } = {}) {
  const calls: string[] = []
  await page.route(
    (url) => url.pathname.startsWith('/api/notifications'),
    async (route) => {
      const req = route.request()
      const path = new URL(req.url()).pathname
      const json = (data: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })
      if (req.method() === 'GET') {
        calls.push('GET')
        if (opts.fail) return json({ message: 'boom' }, 500)
        return json({ items, unreadCount: items.filter((n) => !n.readAt).length })
      }
      calls.push(`${req.method()} ${path}`)
      const now = new Date().toISOString()
      if (path === '/api/notifications/read-all')
        items.forEach((n) => {
          n.readAt ??= now
        })
      const one = path.match(/^\/api\/notifications\/(\d+)\/read$/)
      if (one)
        items
          .filter((n) => n.id === Number(one[1]))
          .forEach((n) => {
            n.readAt ??= now
          })
      return route.fulfill({ status: 204 })
    },
  )
  return calls
}

test('안 읽은 수 배지가 보이고, 9 를 넘으면 9+ 로 줄어든다', async ({ page }) => {
  await mockApi(page, MANAGER)
  await mockNotifications(
    page,
    Array.from({ length: 12 }, (_, i) => note(i + 1)),
  )
  await page.goto('/console/sessions')
  const bell = page.getByRole('button', { name: '알림, 안 읽은 12개' })
  await expect(bell).toBeVisible()
  await expect(bell.getByTestId('bell-badge')).toHaveText('9+')
  const before = await bell.boundingBox()
  expect(before!.width).toBe(32)
})

test('패널: 제목·본문·상대 시각·안 읽음 표시, Esc 로 닫고 종으로 포커스가 돌아온다', async ({ page }) => {
  await mockApi(page, MANAGER)
  await mockNotifications(page, [note(1), note(2, { readAt: ago(1), title: '읽은 알림' })])
  await page.goto('/console/sessions')
  const bell = page.getByRole('button', { name: '알림, 안 읽은 1개' })
  await bell.click()
  const panel = page.getByRole('dialog', { name: '알림' })
  await expect(panel).toBeVisible()
  await expect(bell).toHaveAttribute('aria-expanded', 'true')
  await expect(panel.getByText('AI 감독 서버 준비 완료')).toBeVisible()
  await expect(panel.getByText('3분 전').first()).toBeVisible()
  await expect(panel.getByText('안 읽음,')).toHaveCount(1)
  await expect(panel).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await expect(bell).toBeFocused()
})

test('바깥을 누르면 닫힌다', async ({ page }) => {
  await mockApi(page, MANAGER)
  await mockNotifications(page, [note(1)])
  await page.goto('/console/sessions')
  await page.getByRole('button', { name: /^알림, 안 읽은/ }).click()
  await expect(page.getByRole('dialog', { name: '알림' })).toBeVisible()
  await page.getByRole('main').click({ position: { x: 10, y: 300 } })
  await expect(page.getByRole('dialog', { name: '알림' })).toBeHidden()
})

test('알림을 누르면 읽음 처리한 뒤 회차 상세로 이동하고, 배지가 줄어든다', async ({ page }) => {
  await mockApi(page, MANAGER)
  const calls = await mockNotifications(page, [note(5), note(6, { title: '다른 알림' })])
  // 이동한 회차 상세는 이 검사의 대상이 아니다: 기본 mock 의 빈 배열 응답이 화면을 터뜨리지 않게 404 로 둔다
  await page.route(
    (url) => /^\/api\/console\/sessions\/\d+/.test(url.pathname),
    (route) =>
      route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ message: '회차를 찾을 수 없습니다.' }) }),
  )
  await page.goto('/console/sessions')
  await page.getByRole('button', { name: '알림, 안 읽은 2개' }).click()
  await page
    .getByRole('dialog', { name: '알림' })
    .getByRole('button', { name: /AI 감독 서버 준비 완료/ })
    .click()
  await expect(page).toHaveURL(/\/console\/sessions\/5$/)
  expect(calls).toContain('POST /api/notifications/5/read')
  await expect(page.getByRole('dialog', { name: '알림' })).toBeHidden()
  await expect(page.getByRole('button', { name: '알림, 안 읽은 1개' })).toBeVisible()
})

test('모두 읽음: 배지가 사라지고 버튼은 안 읽은 알림이 없으면 막힌다', async ({ page }) => {
  await mockApi(page, MANAGER)
  const calls = await mockNotifications(page, [note(1), note(2)])
  await page.goto('/console/sessions')
  await page.getByRole('button', { name: '알림, 안 읽은 2개' }).click()
  const all = page.getByRole('button', { name: '모두 읽음' })
  await all.click()
  await expect(page.getByRole('button', { name: '알림, 안 읽은 0개' })).toBeVisible()
  await expect(page.getByTestId('bell-badge')).toHaveCount(0)
  await expect(all).toBeDisabled()
  expect(calls).toContain('POST /api/notifications/read-all')
})

test('알림이 없을 때와 불러오지 못했을 때의 화면', async ({ page }) => {
  await mockApi(page, MANAGER)
  await mockNotifications(page, [])
  await page.goto('/console/sessions')
  await page.getByRole('button', { name: '알림, 안 읽은 0개' }).click()
  await expect(page.getByText('새 알림이 없습니다.')).toBeVisible()

  const failing = await page.context().newPage()
  await mockApi(failing, MANAGER)
  await mockNotifications(failing, [], { fail: true })
  await failing.goto('/console/sessions')
  await failing.getByRole('button', { name: /^알림/ }).click()
  await expect(failing.getByRole('alert')).toContainText('알림을 불러오지 못했습니다.')
  await expect(failing.getByRole('button', { name: '다시 시도' })).toBeVisible()
})

test('30초마다 새 알림을 확인한다', async ({ page }) => {
  test.setTimeout(60_000)
  await mockApi(page, MANAGER)
  const items = [note(1)]
  const calls = await mockNotifications(page, items)
  await page.clock.install()
  await page.goto('/console/sessions')
  await expect(page.getByRole('button', { name: '알림, 안 읽은 1개' })).toBeVisible()
  items.unshift(note(2))
  const n = calls.filter((c) => c === 'GET').length
  await page.clock.fastForward(31_000)
  await expect(page.getByRole('button', { name: '알림, 안 읽은 2개' })).toBeVisible()
  expect(calls.filter((c) => c === 'GET').length).toBeGreaterThan(n)
})
