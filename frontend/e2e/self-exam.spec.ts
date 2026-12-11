import { expect, test, type Page } from '@playwright/test'

// 자가진단 응시 화면(/exam/:id, 실전 맥락 없음). 모킹 방식은 live-proctor.spec.ts 와 같다 (/api route 가로채기 + 보낸 요청 기록).
// 실전 맥락(sessionStorage 의 live exam)은 넣지 않는다.
type Seen = { path: string; method: string; body: string | null }

const USER = { id: 7, email: 'user@example.test', name: '응시자', role: 'USER', companyId: null, companyName: null, emailVerified: true }
const TASK_MINUTES = 40
const ELAPSED = 600 // 10분 지남 → 남은 30:00

async function setup(page: Page, putStatus: () => number = () => 200, attemptExtra: Record<string, unknown> = {}) {
  const seen: Seen[] = []
  await page.addInitScript((u) => {
    localStorage.setItem('pair.auth', JSON.stringify({ token: 't', user: u }))
  }, USER)
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const req = route.request()
      const path = new URL(req.url()).pathname
      seen.push({ path, method: req.method(), body: req.postData() })
      const json = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) })
      if (path === '/api/auth/me') return json(USER)
      if (path === '/api/credits') return json({ balance: 50 })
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
            minutes: TASK_MINUTES,
            openFile: 'src/A.java',
            editableFile: null,
            requirements: [],
            requiredHeadings: [],
            followUps: ['락 순서를 어떻게 정했나요?'],
            notes: [],
          },
          files: ['src/A.java'],
          turns: [],
          chatMaxChars: 1000,
          elapsedSeconds: ELAPSED,
          ...attemptExtra,
        })
      }
      if (path === '/api/attempts/101/chat/stream') {
        const turns = [
          { turn: 1, role: 'user', time: '2026-11-25T00:01:00Z', text: '데드락이 왜 생기나요?' },
          { turn: 2, role: 'ai', time: '2026-11-25T00:01:02Z', text: '락을 서로 반대 순서로 잡기 때문입니다.' },
        ]
        // chatStream 이 읽는 SSE: delta 이벤트(t)들 뒤에 done 이벤트(추가된 턴 배열)
        const sse = (event: string, data: unknown) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`
        return route.fulfill({
          status: 200,
          contentType: 'text/event-stream',
          body: sse('delta', { t: '락을 서로 반대 ' }) + sse('delta', { t: '순서로 잡기 때문입니다.' }) + sse('done', turns),
        })
      }
      if (path === '/api/attempts/101/file' && req.method() === 'GET') return json({ path: 'src/A.java', content: 'class A {}' })
      if (path === '/api/attempts/101/file') {
        const status = putStatus()
        if (status !== 200)
          return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ message: '일시 장애' }) })
        return json({ saved: true })
      }
      if (path === '/api/attempts/101/run') return json({ compiled: true, lines: [], passed: 0, failed: 0, tests: [], diagnostics: [] })
      if (path === '/api/attempts/101/submit' || path === '/api/attempts/101/followups') {
        return json({ id: '101', status: path.endsWith('submit') ? 'FOLLOWUP' : 'SCORING' })
      }
      return json([])
    },
  )
  return seen
}

const count = (seen: Seen[], path: string, method?: string) =>
  seen.filter((r) => r.path === path && (!method || r.method === method)).length

test('자가진단으로 열면 응시 화면과 남은 시간이 뜨고 감독 요청은 가지 않는다', async ({ page }) => {
  const seen = await setup(page)
  await page.goto('/exam/101')
  await expect(page.getByRole('button', { name: '빌드', exact: true })).toBeVisible()
  await expect(page.getByText('주문 과제').first()).toBeVisible()
  // 과제 제한 시간(40분) - 지난 시간(10분) = 30분. 로딩 중 몇 초 지났을 수 있어 29분대도 허용
  await expect(page.getByRole('timer')).toHaveText(/^00:(30:00|29:[2-5]\d)$/)
  await page.waitForTimeout(1500)
  expect(seen.filter((r) => /heartbeat|proctor-events|proctor/.test(r.path))).toEqual([])
})

test('자가진단 응시 화면의 로고는 홈 링크로 남아 있다', async ({ page }) => {
  await setup(page)
  await page.goto('/exam/101')
  await expect(page.locator('header a[href="/"]')).toHaveCount(1)
})

test('편집기에 글을 치면 약 2초 뒤 파일 저장 요청이 간다', async ({ page }) => {
  const seen = await setup(page)
  await page.goto('/exam/101')
  const editor = page.locator('.cm-content').first()
  await expect(editor).toBeVisible()
  await editor.click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type('// 자동저장확인')
  expect(count(seen, '/api/attempts/101/file', 'PUT')).toBe(0)
  await expect.poll(() => count(seen, '/api/attempts/101/file', 'PUT'), { timeout: 8000 }).toBeGreaterThan(0)
  const put = seen.find((r) => r.method === 'PUT' && r.path === '/api/attempts/101/file')!
  expect(JSON.parse(put.body ?? '{}').content).toContain('// 자동저장확인')
})

test('AI 에게 질문하면 답변이 나오고 크레딧을 다시 조회한다', async ({ page }) => {
  const seen = await setup(page)
  await page.goto('/exam/101')
  const input = page.locator('#chat-input')
  await expect(input).toBeVisible()
  // 처음 조회가 끝나 개수가 안정된 뒤 기준을 잡는다
  await expect.poll(() => count(seen, '/api/credits')).toBeGreaterThan(0)
  await page.waitForTimeout(500)
  const before = count(seen, '/api/credits')
  await input.fill('데드락이 왜 생기나요?')
  await page.getByRole('button', { name: /^보내기, 5 크레딧 사용/ }).click()
  await expect(page.getByText('락을 서로 반대 순서로 잡기 때문입니다.').first()).toBeVisible()
  const chat = seen.find((r) => r.path === '/api/attempts/101/chat/stream')!
  expect(JSON.parse(chat.body ?? '{}')).toMatchObject({ message: '데드락이 왜 생기나요?' })
  await expect.poll(() => count(seen, '/api/credits')).toBeGreaterThan(before)
})

test('제출하면 후속 질문으로 바뀌고 답을 내면 리포트로 이동한다', async ({ page }) => {
  const seen = await setup(page)
  await page.goto('/exam/101')
  await expect(page.getByRole('button', { name: '빌드', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '제출', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '풀이를 제출할까요?' })
  await dialog.getByRole('button', { name: '제출', exact: true }).click()
  await expect(page.getByRole('heading', { name: '락 순서를 어떻게 정했나요?' })).toBeVisible()
  expect(count(seen, '/api/attempts/101/submit', 'POST')).toBe(1)
  await page.getByLabel('답변').fill('항상 id 오름차순으로 잡았습니다')
  await page.getByRole('button', { name: '완료하고 채점하기' }).click()
  await expect(page).toHaveURL(/\/report\/101$/)
  const fu = seen.find((r) => r.path === '/api/attempts/101/followups')!
  expect(fu.method).toBe('POST')
  expect(JSON.parse(fu.body ?? '{}')).toEqual({ answers: ['항상 id 오름차순으로 잡았습니다'] })
})

test('저장이 계속 실패하면 안내를 띄우고 내용을 브라우저에 보관하며, 다시 열면 이어서 저장한다', async ({ page }) => {
  test.setTimeout(60_000)
  let status = 503
  const seen = await setup(page, () => status)
  await page.goto('/exam/101')
  const editor = page.locator('.cm-content').first()
  await expect(editor).toBeVisible()
  await editor.click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type('// 보관확인')
  // 2초 뒤 첫 저장, 1·2·4초 간격으로 다시 시도한 뒤에도 실패하면 안내가 뜬다
  await expect(page.getByText('저장하지 못했습니다')).toBeVisible({ timeout: 20_000 })
  expect(count(seen, '/api/attempts/101/file', 'PUT')).toBeGreaterThanOrEqual(4)
  expect(await page.evaluate(() => localStorage.getItem('pair.draft.101'))).toContain('// 보관확인')

  // 서버가 돌아온 뒤 화면을 다시 열면 보관한 내용이 편집기에 있고 곧 저장된다
  status = 200
  const before = count(seen, '/api/attempts/101/file', 'PUT')
  await page.reload()
  await expect(page.locator('.cm-content').first()).toContainText('// 보관확인')
  await expect.poll(() => count(seen, '/api/attempts/101/file', 'PUT'), { timeout: 10_000 }).toBeGreaterThan(before)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('pair.draft.101'))).toBeNull()
})

test('빌드가 8초 넘게 걸리면 서버가 혼잡해 기다리는 중일 수 있다는 안내가 뜬다', async ({ page }) => {
  test.setTimeout(40_000)
  await setup(page)
  await page.route(
    (url) => url.pathname === '/api/attempts/101/build',
    async (route) => {
      await new Promise((r) => setTimeout(r, 11_000))
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ compiled: true, lines: [], diagnostics: [], millis: 1 }),
      })
    },
  )
  await page.goto('/exam/101')
  await page.getByRole('button', { name: '빌드', exact: true }).click()
  await expect(page.getByText('컴파일하고 있습니다')).toBeVisible()
  await expect(page.getByText('서버가 혼잡해 순서를 기다리는 중일 수 있습니다')).toBeVisible({ timeout: 15_000 })
})

test('서버가 읽기 전용이라고 알려 준 파일은 READ ONLY 로 보이고 편집할 수 없다', async ({ page }) => {
  await setup(page, undefined, { readOnlyFiles: ['src/A.java'] })
  await page.goto('/exam/101')
  await expect(page.getByText('READ ONLY')).toBeVisible()
  await expect(page.locator('.cm-content[contenteditable="true"]')).toHaveCount(0)
})

test('출력 비교형: 사례 칩으로 고른 사례만 실행하고, 내 입력은 my_1.in 으로 저장된다', async ({ page }) => {
  const seen = await setup(page, undefined, { files: ['src/A.java', 'cases/sample_1.in', 'cases/sample_2.in', 'cases/my_1.in'] })
  await page.goto('/exam/101')
  const run = page.getByRole('button', { name: '실행', exact: true })
  await run.click()
  await expect.poll(() => count(seen, '/api/attempts/101/run', 'POST')).toBe(1)
  expect(seen.find((r) => r.path.endsWith('/run'))!.body).toBeNull() // 전체: 사례 지정 없음

  const cases = page.getByRole('button', { name: /^케이스/ })
  await cases.click()
  await page.getByRole('button', { name: '예시 2', exact: true }).click()
  await expect(cases).toContainText('예시 2')
  await run.click()
  await expect.poll(() => count(seen, '/api/attempts/101/run', 'POST')).toBe(2)
  expect(JSON.parse(seen.filter((r) => r.path.endsWith('/run'))[1].body ?? '{}')).toEqual({ cases: ['sample_2'] })

  await cases.click()
  await page.getByRole('button', { name: '내 입력', exact: true }).click()
  await page.getByLabel('내 입력').fill('7 8')
  await run.click()
  await expect.poll(() => count(seen, '/api/attempts/101/run', 'POST')).toBe(3)
  const put = seen.find((r) => r.method === 'PUT' && r.path === '/api/attempts/101/file' && r.body?.includes('7 8'))
  expect(put).toBeTruthy()
  expect(JSON.parse(seen.filter((r) => r.path.endsWith('/run'))[2].body ?? '{}')).toEqual({ cases: ['my_1'] })

  await cases.click()
  await page.getByRole('button', { name: '예시 1을 내 입력으로 복사' }).click()
  await expect(page.getByLabel('내 입력')).toHaveValue('class A {}') // 모킹된 파일 내용
})

test('출력 창은 손잡이를 키보드로 움직여 높이를 바꾸고, 두 번 누르면 기본 높이로 돌아간다', async ({ page }) => {
  await setup(page)
  await page.goto('/exam/101')
  const handle = page.getByRole('separator', { name: '출력 창 높이 조절' })
  await expect(handle).toHaveAttribute('aria-valuenow', '240')
  await handle.focus()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect(handle).toHaveAttribute('aria-valuenow', '272')
  await expect(page.getByText('질문과 첨부 파일은')).toHaveCount(0)
  await handle.dblclick()
  await expect(handle).toHaveAttribute('aria-valuenow', '240')
  const box = (await handle.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2, box.y - 98, { steps: 5 })
  await page.mouse.up()
  await expect(handle).toHaveAttribute('aria-valuenow', '340')
})
