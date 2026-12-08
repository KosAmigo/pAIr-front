import { expect, test, type Page } from '@playwright/test'

// 후속 질문 화면: 응시별 질문과 가리킨 턴 인용. 모킹 방식은 self-exam.spec.ts 와 같다.
const USER = { id: 7, email: 'user@example.test', name: '응시자', role: 'USER', companyId: null, companyName: null, emailVerified: true }

type Extra = Record<string, unknown>

/** 응시 조회(GET /api/attempts/101)는 호출 순서대로 replies 를 돌려준다(마지막 값을 계속 반복). 제출 뒤에는 FOLLOWUP 상태로 본다 */
async function setup(page: Page, replies: Array<{ attempt?: Extra; delayMs?: number }>) {
  let calls = 0
  let submitted = false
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
      if (path === '/api/attempts/101') {
        const n = submitted ? ++calls : 0
        const reply = n === 0 ? {} : replies[Math.min(n - 1, replies.length - 1)]
        if (reply.delayMs) await new Promise((r) => setTimeout(r, reply.delayMs))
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
            status: n === 0 ? 'SOLVING' : 'FOLLOWUP',
            followUpAnswers: [],
            error: null,
            followUpQuestions: null,
            ...reply.attempt,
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
            followUps: ['고정 질문 하나', '고정 질문 둘', '고정 질문 셋'],
            notes: [],
          },
          files: ['src/A.java'],
          turns: [],
          chatMaxChars: 1000,
          elapsedSeconds: 600,
        })
      }
      if (path === '/api/attempts/101/file')
        return json(req.method() === 'GET' ? { path: 'src/A.java', content: 'class A {}' } : { saved: true })
      if (path === '/api/attempts/101/submit') {
        submitted = true
        return json({ id: '101', status: 'FOLLOWUP' })
      }
      return json([])
    },
  )
}

async function submit(page: Page) {
  await page.goto('/exam/101')
  await expect(page.getByRole('button', { name: '빌드', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '제출', exact: true }).click()
  await page.getByRole('dialog', { name: '풀이를 제출할까요?' }).getByRole('button', { name: '제출', exact: true }).click()
}

const GENERATED = {
  followUpQuestions: ['중복 id는 어떻게 처리했나요?', '따로 돌려 본 입력이 있나요?', '남은 한계는 무엇인가요?'],
  followUpMeta: [
    { kind: 'DECISION', turn: 5, quote: '중복 id는 무시하고 먼저 온 값만 쓰면 됩니다.', generated: true },
    { kind: 'CHECK', turn: null, quote: null, generated: true },
    { kind: 'LIMIT', turn: null, quote: null, generated: false },
  ],
}

test('meta가 있으면 종류 표시와 턴 인용이 보인다', async ({ page }) => {
  await setup(page, [{ attempt: GENERATED }])
  await submit(page)
  await expect(page.getByRole('heading', { name: '중복 id는 어떻게 처리했나요?' })).toBeVisible()
  await expect(page.getByTestId('followup-kind')).toHaveText('결정')
  const quote = page.getByTestId('followup-quote')
  await expect(quote).toContainText('#T5')
  await expect(quote).toContainText('중복 id는 무시하고 먼저 온 값만 쓰면 됩니다.')
  await expect(quote.getByLabel('AI의 말')).toBeVisible()
  // 답 입력 칸은 인용과 따로 있다
  await page.getByLabel('답변').fill('먼저 온 값만 썼습니다')
  await page.getByRole('button', { name: '다음' }).click()
  // 인용 없는 확인 질문: 종류만 보인다
  await expect(page.getByRole('heading', { name: '따로 돌려 본 입력이 있나요?' })).toBeVisible()
  await expect(page.getByTestId('followup-kind')).toHaveText('확인')
  await expect(page.getByTestId('followup-quote')).toHaveCount(0)
  await page.getByRole('button', { name: '다음' }).click()
  // generated false 는 meta 없이 질문만
  await expect(page.getByRole('heading', { name: '남은 한계는 무엇인가요?' })).toBeVisible()
  await expect(page.getByTestId('followup-kind')).toHaveCount(0)
})

test('meta가 없으면 지금처럼 질문만 보인다', async ({ page }) => {
  await setup(page, [{}])
  await submit(page)
  await expect(page.getByRole('heading', { name: '고정 질문 하나' })).toBeVisible()
  await expect(page.getByTestId('followup-kind')).toHaveCount(0)
  await expect(page.getByTestId('followup-quote')).toHaveCount(0)
  await page.getByLabel('답변').fill('답')
  await expect(page.getByRole('button', { name: '다음' })).toBeEnabled()
})

test('질문을 만드는 동안 로딩을 보이고 끝나면 질문으로 바뀐다', async ({ page }) => {
  await setup(page, [{ attempt: { followUpGenerating: true } }, { attempt: GENERATED }])
  await submit(page)
  await expect(page.getByRole('status').filter({ hasText: '질문을 만들고' })).toContainText('질문을 만들고 있어요')
  await expect(page.getByLabel('답변')).toBeDisabled()
  await expect(page.getByRole('button', { name: '다음' })).toBeDisabled()
  await expect(page.getByRole('heading', { name: '중복 id는 어떻게 처리했나요?' })).toBeVisible({ timeout: 8000 })
  await expect(page.getByLabel('답변')).toBeEnabled()
})

test('응답이 늦어도 로딩을 보이고 질문이 오면 바뀐다', async ({ page }) => {
  await setup(page, [{ attempt: GENERATED, delayMs: 1500 }])
  await submit(page)
  await expect(page.getByRole('status').filter({ hasText: '질문을 만들고' })).toContainText('질문을 만들고 있어요')
  await expect(page.getByTestId('followup-quote')).toBeVisible({ timeout: 8000 })
})
