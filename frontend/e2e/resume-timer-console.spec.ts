// 세 가지 고침:
// 1) 자가진단 이어 풀기: 남은 시간은 서버가 센 "화면을 보고 푼 시간"으로 맞추고, 화면이 안 보이는 동안은 멈춘다(음수가 되지 않음)
// 2) 관리자 회사 상세 머리: 회사 #id 대신 회사 이름
// 3) 도입 문의: 처리된 문의는 X 로 숨기고(서버에 저장, 모든 관리자), 숨긴 문의는 다시 볼 수 있다
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './mock'

const USER = { id: 7, email: 'user@example.test', name: '응시자', role: 'USER', companyId: null, companyName: null, emailVerified: true }

/** 사흘 전에 시작한 40분 과제를 이어 푼다. 서버는 화면을 보고 푼 시간 10분(600초)을 돌려준다 */
async function resumeSetup(page: Page, serverElapsed: { value: number }) {
  const pings: number[] = []
  await page.addInitScript((u) => {
    localStorage.setItem('pair.auth', JSON.stringify({ token: 't', user: u }))
  }, USER)
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const req = route.request()
      const path = new URL(req.url()).pathname
      const json = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) })
      if (path === '/api/auth/me') return json(USER)
      if (path === '/api/credits') return json({ balance: 50 })
      if (path === '/api/attempts/101/active') {
        pings.push(Date.now())
        return json({ elapsedSeconds: serverElapsed.value })
      }
      if (path === '/api/attempts/101') {
        return json({
          attempt: {
            id: '101',
            taskId: 'order-deadlock',
            provider: 'openai',
            model: 'm',
            startedAt: '2026-11-27T00:00:00Z',
            submittedAt: null,
            followupsDoneAt: null,
            firstValidAt: null,
            status: 'SOLVING',
            followUpAnswers: [],
            error: null,
            followUpQuestions: null,
          },
          task: {
            id: 'order-deadlock',
            type: 'dev',
            title: '주문 과제',
            description: [],
            minutes: 40,
            openFile: 'src/A.java',
            editableFile: null,
            requirements: [],
            requiredHeadings: [],
            followUps: ['질문'],
            notes: [],
          },
          files: ['src/A.java'],
          turns: [],
          chatMaxChars: 1000,
          elapsedSeconds: serverElapsed.value,
        })
      }
      if (path === '/api/attempts/101/file') return json({ path: 'src/A.java', content: 'class A {}' })
      return json([])
    },
  )
  return { pings }
}

test('이어 풀기: 남은 시간은 서버가 센 푼 시간 기준이고, 다시 보일 때 서버와 맞춘다', async ({ page }) => {
  const server = { value: 600 }
  const { pings } = await resumeSetup(page, server)
  await page.goto('/exam/101')
  const timer = page.getByRole('timer')
  // 사흘 전 시작이지만 푼 시간은 10분 → 30분 언저리가 남는다(음수가 아님)
  await expect(timer).toHaveText(/^00:(30:00|29:5\d)$/)

  // 화면이 다시 보이면 서버에 신호를 보내 서버 값(20분)으로 맞춘다
  server.value = 1200
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect.poll(() => pings.length).toBeGreaterThan(0)
  await expect(timer).toHaveText(/^00:(20:00|19:5\d)$/)
  await expect(timer).not.toContainText('-')
})

test('관리자 회사 상세 머리에 회사 이름이 보인다', async ({ page }) => {
  await mockApi(page)
  await page.route(
    (url) => url.pathname === '/api/admin/companies/4',
    (route) =>
      route.fulfill({
        json: {
          company: { id: 4, name: '아미고테크', businessNo: '111-11-11111', contact: '박담당', createdAt: '2026-11-01T00:00:00Z' },
          members: [],
        },
      }),
  )
  await page.goto('/console/companies/4')
  await expect(page.getByRole('heading', { name: '아미고테크' })).toBeVisible()
  await expect(page.getByText('회사 #4')).toHaveCount(0)
})

test('처리된 도입 문의는 X 로 서버에 숨기고, 새로고침해도 숨겨져 있으며 다시 보일 수 있다', async ({ page }) => {
  await mockApi(page)
  const inquiry = (id: number, companyName: string, status: string) => ({
    id,
    companyName,
    businessNo: '111-11-11111',
    contactName: '박담당',
    contactEmail: `c${id}@example.test`,
    message: null,
    status,
    members: [{ name: '박담당', email: `c${id}@example.test`, role: 'MANAGER' }],
    createdAt: '2026-11-30T00:00:00Z',
  })
  // 서버가 숨김 여부를 기억한다(모든 관리자에게 함께)
  const dismissed = new Set<number>()
  const calls: string[] = []
  await page.route(
    (url) => url.pathname.startsWith('/api/admin/company-inquiries'),
    (route) => {
      const path = new URL(route.request().url()).pathname
      const m = path.match(/\/company-inquiries\/(\d+)\/(dismiss|restore)$/)
      if (m) {
        calls.push(`${m[2]} ${m[1]}`)
        if (m[2] === 'dismiss') dismissed.add(Number(m[1]))
        else dismissed.delete(Number(m[1]))
        return route.fulfill({ status: 204, body: '' })
      }
      return route.fulfill({
        json: [inquiry(1, '안조박초', 'APPROVED'), inquiry(2, '새로운회사', 'PENDING')].map((i) => ({
          ...i,
          dismissed: dismissed.has(i.id),
        })),
      })
    },
  )
  await page.goto('/console/companies')
  const approved = page.getByRole('heading', { name: /안조박초/ })
  await expect(approved).toBeVisible()
  // 대기 중 문의에는 숨기기 버튼이 없다
  await expect(page.getByRole('button', { name: '새로운회사 문의 숨기기' })).toHaveCount(0)

  await page.getByRole('button', { name: '안조박초 문의 숨기기' }).click()
  await expect(approved).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('heading', { name: /새로운회사/ })).toBeVisible()
  await expect(approved).toHaveCount(0)

  await page.getByRole('button', { name: '숨긴 문의 1건 보기' }).click()
  await expect(approved).toBeVisible()
  await page.getByRole('button', { name: '다시 보이기' }).click()
  // 숨긴 문의가 없어지면 보기 버튼도 사라진다
  await expect(page.getByRole('button', { name: /숨긴 문의/ })).toHaveCount(0)
  await expect(approved).toBeVisible()
  expect(calls).toEqual(['dismiss 1', 'restore 1'])
})
