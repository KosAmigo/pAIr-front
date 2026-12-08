// 추론 서버 콘솔: 상태 표시, 켜기·끄기, 응시자가 있을 때 끄기 경고(409 → force=true), 권한 숨김.
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './mock'

const base = {
  state: 'OFF',
  errorReason: null,
  startedAt: null,
  uptimeSeconds: 0,
  costPerHourUsd: 0.69,
  costUsd: null,
  gpuName: null,
  activeParticipants: 0,
  idleSince: null,
  autoStopAt: null,
}
const ready = { ...base, state: 'READY', uptimeSeconds: 200, costUsd: 0.04, gpuName: 'RTX 4090', startedAt: '2026-11-30T05:00:00Z' }

async function setup(
  page: Page,
  initial: Record<string, unknown>,
  requests: Record<string, unknown>[] = [],
  notifyReply: { status: number; json: unknown } | null = null,
) {
  let current = initial
  const stops: string[] = []
  const notifies: string[] = []
  await page.route(
    (url) => url.pathname.startsWith('/api/admin/vision-server'),
    (route) => {
      const u = new URL(route.request().url())
      const m = route.request().method()
      // 켜기 요청 목록(/requests)은 상태가 아니라 배열이다
      if (m === 'GET' && u.pathname.endsWith('/requests')) return route.fulfill({ json: requests })
      if (m === 'POST' && u.pathname.endsWith('/notify')) {
        notifies.push(u.pathname)
        if (notifyReply) return route.fulfill(notifyReply)
        const id = Number(u.pathname.split('/').at(-2))
        const hit = requests.find((r) => r.sessionId === id)
        if (hit) hit.notifiedAt = new Date().toISOString()
        return route.fulfill({ json: { sessionId: id, notifiedAt: new Date().toISOString() } })
      }
      if (m === 'GET') return route.fulfill({ json: current })
      if (u.pathname.endsWith('/start')) {
        current = { ...base, state: 'STARTING' }
        return route.fulfill({ status: 202, json: current })
      }
      stops.push(u.searchParams.get('force') ?? '')
      if (current.activeParticipants && u.searchParams.get('force') !== 'true') {
        return route.fulfill({ status: 409, json: { code: 'ACTIVE_PARTICIPANTS', activeParticipants: current.activeParticipants } })
      }
      current = { ...base, state: 'STOPPING' }
      return route.fulfill({ status: 202, json: current })
    },
  )
  return { stops, notifies, set: (s: Record<string, unknown>) => (current = s) }
}

test('꺼짐 → 켜기를 누르면 켜는 중으로 바뀐다', async ({ page }) => {
  await mockApi(page)
  await setup(page, base)
  await page.goto('/console/vision-server')
  await expect(page.getByRole('status', { name: '추론 서버 상태' })).toHaveText('꺼짐')
  await expect(page.getByRole('button', { name: '끄기' })).toBeDisabled()
  await page.getByRole('button', { name: '켜기' }).click()
  await expect(page.getByRole('status', { name: '추론 서버 상태' })).toHaveText('켜는 중')
  await expect(page.getByRole('button', { name: '켜기' })).toBeDisabled()
})

test('준비됨이면 켜진 시간·요금·GPU·응시자 수와 자동 끄기 안내를 보여 준다', async ({ page }) => {
  await mockApi(page)
  const at = new Date(2026, 10, 30, 15, 30).toISOString()
  await setup(page, { ...ready, autoStopAt: at })
  await page.goto('/console/vision-server')
  await expect(page.getByRole('status', { name: '추론 서버 상태' })).toHaveText('준비됨')
  await expect(page.getByText('3분 20초')).toBeVisible()
  await expect(page.getByText('$0.04')).toBeVisible()
  await expect(page.getByText('시간당 $0.69')).toBeVisible()
  await expect(page.getByText('RTX 4090')).toBeVisible()
  await expect(page.getByText('0명')).toBeVisible()
  await expect(page.getByText('응시자가 없어 15:30 에 자동으로 꺼집니다')).toBeVisible()
})

test('오류 상태는 이유를 보여 준다', async ({ page }) => {
  await mockApi(page)
  await setup(page, { ...base, state: 'ERROR', errorReason: 'GPU 재고가 없습니다' })
  await page.goto('/console/vision-server')
  await expect(page.getByRole('status', { name: '추론 서버 상태' })).toHaveText('오류')
  await expect(page.getByRole('alert')).toContainText('GPU 재고가 없습니다')
})

test('응시자가 있으면 끄기에서 경고하고, 확인하면 force=true 로 다시 요청한다', async ({ page }) => {
  await mockApi(page)
  const { stops } = await setup(page, { ...ready, activeParticipants: 3 })
  await page.goto('/console/vision-server')
  await page.getByRole('button', { name: '끄기' }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog.getByText('시험 중인 응시자가 3명 있습니다')).toBeVisible()
  await dialog.getByRole('button', { name: '취소' }).click()
  await expect(dialog).toHaveCount(0)
  expect(stops).toEqual(['false'])

  await page.getByRole('button', { name: '끄기' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: '그래도 끄기' }).click()
  await expect(page.getByRole('status', { name: '추론 서버 상태' })).toHaveText('끄는 중')
  expect(stops).toEqual(['false', 'false', 'true'])
})

test('응시자가 없으면 경고 없이 바로 끈다', async ({ page }) => {
  await mockApi(page)
  const { stops } = await setup(page, ready)
  await page.goto('/console/vision-server')
  await page.getByRole('button', { name: '끄기' }).click()
  await expect(page.getByRole('status', { name: '추론 서버 상태' })).toHaveText('끄는 중')
  expect(stops).toEqual(['false'])
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
})

test('관리자 메뉴에는 추론 서버가 보인다', async ({ page }) => {
  await mockApi(page)
  await setup(page, base)
  await page.goto('/console/sessions')
  await expect(page.getByRole('link', { name: '추론 서버' })).toBeVisible()
})

for (const role of ['MANAGER', 'PROCTOR'] as const) {
  test(`${role} 에게는 메뉴도 주소도 막힌다`, async ({ page }) => {
    await mockApi(page, {
      id: 2,
      email: 'm@example.test',
      name: '담당',
      role,
      companyId: 1,
      companyName: '아미고테크',
      emailVerified: true,
      passwordChangeRequired: false,
    })
    await setup(page, base)
    await page.goto('/console/vision-server')
    await expect(page).toHaveURL(/\/console\/sessions/)
    await expect(page.getByRole('link', { name: '추론 서버' })).toHaveCount(0)
    await expect(page.getByRole('status', { name: '추론 서버 상태' })).toHaveCount(0)
  })
}

test('켜기 요청마다 기한과 남은 시간을 보여 주고 지나면 위험색', async ({ page }) => {
  await mockApi(page)
  const H = 3600_000
  const row = (id: number, startInMs: number, handled = false) => ({
    sessionId: id,
    companyName: '회사',
    sessionTitle: `회차${id}`,
    startsAt: new Date(Date.now() + startInMs).toISOString(),
    requestedAt: new Date().toISOString(),
    handled,
    notifiedAt: null as string | null,
  })
  await setup(page, base, [row(1, 3 * H + 30_000), row(2, 1.5 * H), row(3, 40 * 60_000), row(4, 5 * H, true)])
  await page.goto('/console/vision-server')
  const d = page.getByTestId('request-deadline')
  await expect(d).toHaveCount(3)
  await expect(d.nth(0)).toHaveAttribute('data-level', 'late')
  await expect(d.nth(0)).toContainText('기한 지남 · 시작까지')
  await expect(d.nth(1)).toHaveAttribute('data-level', 'warn')
  await expect(d.nth(2)).toHaveAttribute('data-level', 'ok')
  await expect(d.nth(2)).toContainText('켜기 기한')
  await expect(d.nth(2)).toContainText('2시간 ')
})

test('켰다고 알리기: 준비됨이 아니면 꺼 두고 이유를 보여 준다', async ({ page }) => {
  await mockApi(page)
  const r = {
    sessionId: 1,
    companyName: '회사',
    sessionTitle: '회차1',
    startsAt: new Date(Date.now() + 5 * 3600_000).toISOString(),
    requestedAt: new Date().toISOString(),
    handled: false,
    notifiedAt: null,
  }
  await setup(page, base, [r])
  await page.goto('/console/vision-server')
  await expect(page.getByTestId('request-notice')).toHaveText('알림 전')
  const btn = page.getByRole('button', { name: '켰다고 알리기' })
  await expect(btn).toBeDisabled()
  await expect(btn.locator('xpath=..')).toHaveAttribute('title', /준비됨일 때만/)
})

test('켰다고 알리기: 보내면 알림 보냄 시각과 다시 알리기로 바뀌고 버튼 폭은 그대로', async ({ page }) => {
  await mockApi(page)
  const r = {
    sessionId: 1,
    companyName: '회사',
    sessionTitle: '회차1',
    startsAt: new Date(Date.now() + 5 * 3600_000).toISOString(),
    requestedAt: new Date().toISOString(),
    handled: true,
    notifiedAt: null,
  }
  const api = await setup(page, ready, [r])
  await page.goto('/console/vision-server')
  const btn = page.getByRole('button', { name: '켰다고 알리기' })
  await expect(btn).toBeEnabled()
  const before = (await btn.boundingBox())!.width
  await btn.click()
  await expect(page.getByText('알림을 보냈습니다')).toBeVisible()
  await expect(page.getByTestId('request-notice')).toContainText('알림 보냄')
  const again = page.getByRole('button', { name: '다시 알리기' })
  await expect(again).toBeEnabled()
  expect((await again.boundingBox())!.width).toBe(before)
  expect(api.notifies).toEqual(['/api/admin/vision-server/requests/1/notify'])
})

test('켰다고 알리기: 실패하면 오류를 보여 준다', async ({ page }) => {
  await mockApi(page)
  const r = {
    sessionId: 1,
    companyName: '회사',
    sessionTitle: '회차1',
    startsAt: new Date(Date.now() + 5 * 3600_000).toISOString(),
    requestedAt: new Date().toISOString(),
    handled: true,
    notifiedAt: null,
  }
  await setup(page, ready, [r], { status: 502, json: { code: 'MAIL_FAILED', message: '메일을 보내지 못했습니다.' } })
  await page.goto('/console/vision-server')
  await page.getByRole('button', { name: '켰다고 알리기' }).click()
  await expect(page.getByRole('alert').filter({ hasText: '메일을 보내지 못했습니다' })).toBeVisible()
  await expect(page.getByTestId('request-notice')).toHaveText('알림 전')
})
