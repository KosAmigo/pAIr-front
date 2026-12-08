import { expect, test } from '@playwright/test'

const LONG_WORD = 'x'.repeat(400)
const LONG_CODE = `const value = ${'abcdefghij'.repeat(40)}(${'1,'.repeat(80)})`
const MODEL = 'gpt-6-luna'

test('긴 글을 보내도 채팅 말풍선이 영역 밖으로 나가지 않고, 모델 이름은 보이지 않는다', async ({ page }) => {
  const user = { id: 7, email: 'user@example.test', name: '응시자', role: 'USER', companyId: null, companyName: null, emailVerified: true }
  await page.addInitScript((u) => localStorage.setItem('pair.auth', JSON.stringify({ token: 't', user: u })), user)
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    (route) => {
      const path = new URL(route.request().url()).pathname
      const json = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) })
      if (path === '/api/auth/me') return json(user)
      if (path === '/api/credits') return json({ balance: 50 })
      if (path === '/api/attempts/401') {
        return json({
          attempt: {
            id: '401',
            taskId: 't-a',
            provider: 'openai',
            model: MODEL,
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
            id: 't-a',
            type: 'dev',
            title: '주문 과제',
            description: [],
            minutes: 60,
            openFile: 'src/A.java',
            editableFile: null,
            requirements: [],
            requiredHeadings: [],
            followUps: ['질문'],
            notes: [],
          },
          files: ['src/A.java'],
          turns: [
            { turn: 1, role: 'user', time: '10:00', text: LONG_WORD },
            { turn: 2, role: 'ai', time: '10:00', text: `${LONG_CODE}\n${LONG_WORD}` },
          ],
          chatMaxChars: 1000,
          elapsedSeconds: 1,
          language: 'java',
          languages: ['java'],
        })
      }
      if (path.endsWith('/file')) return json({ path: 'src/A.java', content: 'class A {}' })
      return json([])
    },
  )
  await page.goto('/exam/401')
  const list = page.getByRole('list').filter({ hasText: '#T01' })
  await expect(list).toBeVisible()
  // 말풍선 글이 목록 폭(스크롤 없이) 안에 들어온다
  const overflow = await list.evaluate((ol) => {
    const box = ol.getBoundingClientRect()
    const wide = [...ol.querySelectorAll('p')].filter((p) => p.getBoundingClientRect().right > box.right + 1)
    return { wide: wide.length, scroll: ol.scrollWidth - ol.clientWidth }
  })
  expect(overflow).toEqual({ wide: 0, scroll: 0 })

  // 입력창에 긴 글을 쳐도 가로로 넘치지 않는다
  const input = page.getByRole('textbox', { name: 'AI에게 질문' })
  await input.fill(LONG_WORD)
  const box = await input.evaluate((el) => ({ scroll: el.scrollWidth - el.clientWidth }))
  expect(box.scroll).toBeLessThanOrEqual(0)

  // 모델 이름은 화면 상단이나 채팅 머리에 없고, 입력줄 아래에만 작게 있다
  await expect(page.getByRole('banner')).not.toContainText(MODEL)
  await expect(page.getByText('AI ASSISTANT').locator('..')).not.toContainText(MODEL)
  await expect(page.getByTitle(`모델: ${MODEL}`)).toBeVisible()
  await expect(page.getByTitle(/로 보내기$/)).toBeVisible()
})
