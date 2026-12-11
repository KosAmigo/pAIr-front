import { expect, test, type Page } from '@playwright/test'

// 자가진단 AI 채팅 입력 곁의 크레딧 비용 표시. 잔액이 모자라면 보내기 전에 막고, 관리자에게는 보이지 않는다.
const USER = { id: 7, email: 'user@example.test', name: '응시자', role: 'USER', companyId: null, companyName: null, emailVerified: true }

async function setup(page: Page, balance: number, role: 'USER' | 'ADMIN' = 'USER') {
  const user = { ...USER, role }
  const chats: string[] = []
  await page.addInitScript((u) => {
    localStorage.setItem('pair.auth', JSON.stringify({ token: 't', user: u }))
  }, user)
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const req = route.request()
      const path = new URL(req.url()).pathname
      const json = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) })
      if (path === '/api/auth/me') return json(user)
      if (path === '/api/credits') return json({ balance })
      if (path === '/api/attempts/101') {
        return json({
          attempt: {
            id: '101',
            taskId: 'order-deadlock',
            provider: 'openai',
            model: 'm',
            startedAt: '2026-11-25T00:00:00Z',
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
            followUps: [],
            notes: [],
          },
          files: ['src/A.java'],
          turns: [],
          chatMaxChars: 1000,
          elapsedSeconds: 600,
        })
      }
      if (path === '/api/attempts/101/chat/stream') {
        chats.push(req.postData() ?? '')
        return route.fulfill({ status: 200, contentType: 'text/event-stream', body: 'event: done\ndata: []\n\n' })
      }
      if (path === '/api/attempts/101/file' && req.method() === 'GET') return json({ path: 'src/A.java', content: 'class A {}' })
      return json([])
    },
  )
  return chats
}

test('보내기 버튼 안에 비용 숫자 하나만 보이고, 스크린리더에는 문장으로 읽힌다', async ({ page }) => {
  await setup(page, 50)
  await page.goto('/exam/101')
  await expect(page.locator('#chat-input')).toBeVisible({ timeout: 20000 })
  const send = page.getByRole('button', { name: '보내기, 5 크레딧 사용' })
  await expect(send.getByTestId('credit-cost')).toHaveText('5')
  await expect(page.getByRole('link', { name: '충전' })).toHaveCount(0)
})

test('잔액이 모자라면 경고와 충전 링크를 보이고 보내기를 막는다', async ({ page }) => {
  const chats = await setup(page, 3)
  await page.goto('/exam/101')
  await expect(page.locator('#chat-input')).toBeVisible({ timeout: 20000 })
  await expect(page.getByRole('alert').filter({ hasText: '크레딧이 모자랍니다' })).toBeVisible()
  await expect(page.getByRole('link', { name: '충전', exact: true })).toHaveAttribute('href', '/credits')
  await expect(page.getByRole('button', { name: /^보내기/ })).toBeDisabled()
  await page.locator('#chat-input').fill('질문입니다')
  await page.locator('#chat-input').press('Control+Enter')
  await page.waitForTimeout(300)
  expect(chats).toEqual([])
})

test('관리자에게는 비용 표시가 없다', async ({ page }) => {
  await setup(page, 0, 'ADMIN')
  await page.goto('/exam/101')
  await expect(page.locator('#chat-input')).toBeVisible({ timeout: 20000 })
  await expect(page.getByTestId('credit-cost')).toHaveCount(0)
  await page.locator('#chat-input').fill('질문입니다')
  await expect(page.getByRole('button', { name: '전송' })).toBeEnabled()
  await expect(page.getByRole('button', { name: /크레딧 사용/ })).toHaveCount(0)
})
