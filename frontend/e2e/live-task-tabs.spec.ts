import { expect, test, type Page } from '@playwright/test'

const INVITE = 'B'.repeat(43)
const TASKS = [
  { taskId: 't-a', attemptId: '201', title: '아주 아주 긴 제목의 첫 번째 과제입니다 길어요 길어' },
  { taskId: 't-b', attemptId: '202', title: '둘' },
  { taskId: 't-c', attemptId: '203', title: '셋 과제' },
]

type State = { submitted: Set<string>; language: string; changed: string[]; followed: string[] }

/** 실전 응시 API 를 흉내 낸다: 과제 3개, 과제별 제출 상태, 언어 전환 */
async function setup(page: Page, opts: { tasks?: typeof TASKS; languages?: string[]; languageForbidden?: boolean } = {}) {
  const tasks = opts.tasks ?? TASKS
  const languages = opts.languages ?? ['java', 'python', 'cpp']
  const state: State = { submitted: new Set(), language: 'java', changed: [], followed: [] }
  await page.addInitScript(
    ({ invite, attempts }) => {
      sessionStorage.setItem(
        'pair:live-exam',
        JSON.stringify({
          invite,
          title: '회차',
          startsAt: '2020-01-01T00:00:00Z',
          endsAt: '2099-01-01T00:00:00Z',
          proctoring: false,
          attempts,
          serverOffsetMs: 0,
        }),
      )
    },
    { invite: INVITE, attempts: Object.fromEntries(tasks.map((t) => [t.taskId, t.attemptId])) },
  )
  const entry = () => ({
    sessionTitle: '회차',
    name: '응시자',
    email: 'a@b.c',
    startsAt: '2020-01-01T00:00:00Z',
    endsAt: '2099-01-01T00:00:00Z',
    serverNow: new Date().toISOString(),
    phase: 'RUNNING',
    proctoring: false,
    consented: true,
    startedAt: '2020-01-01T00:00:00Z',
    submittedAt: null,
    taskIds: tasks.map((t) => t.taskId),
    attempts: Object.fromEntries(tasks.map((t) => [t.taskId, t.attemptId])),
    tasks: tasks.map((t) => ({ taskId: t.taskId, attemptId: t.attemptId, submitted: state.submitted.has(t.taskId) })),
    linkExpired: false,
  })
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    (route) => {
      const req = route.request()
      const path = new URL(req.url()).pathname
      const json = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) })
      const attempt = /^\/api\/attempts\/(\d+)$/.exec(path)
      if (attempt) {
        const t = tasks.find((x) => x.attemptId === attempt[1])!
        const solving = !state.submitted.has(t.taskId)
        return json({
          attempt: {
            id: t.attemptId,
            taskId: t.taskId,
            provider: 'openai',
            model: 'm',
            startedAt: '2026-11-25T00:00:00Z',
            submittedAt: null,
            followupsDoneAt: null,
            firstValidAt: null,
            status: solving ? 'SOLVING' : 'SCORING',
            followUpAnswers: [],
            error: null,
            followUpQuestions: null,
          },
          task: {
            id: t.taskId,
            type: 'dev',
            title: t.title,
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
          turns: [],
          chatMaxChars: 1000,
          elapsedSeconds: 1,
          language: state.language,
          languages,
        })
      }
      if (path.endsWith('/language')) {
        if (opts.languageForbidden) {
          return route.fulfill({
            status: 403,
            contentType: 'application/json',
            body: JSON.stringify({ message: '실전 시험에서는 이용할 수 없습니다.' }),
          })
        }
        state.language = (req.postDataJSON() as { language: string }).language
        state.changed.push(state.language)
        return json({ taskId: 't-a', language: state.language, languages })
      }
      if (path.endsWith('/file')) {
        return json({ path: 'src/A.java', content: state.changed.length ? '// 초기 코드' : 'class A {}' })
      }
      if (path.endsWith('/submit') && path.startsWith('/api/attempts/')) return json({})
      if (path.endsWith('/followups')) {
        state.followed.push(path)
        return json({})
      }
      const taskSubmit = /\/api\/entry\/[^/]+\/tasks\/([^/]+)\/submit$/.exec(path)
      if (taskSubmit) {
        state.submitted.add(decodeURIComponent(taskSubmit[1]))
        return json(entry())
      }
      if (/\/api\/entry\/[^/]+$/.test(path)) return json(entry())
      if (path.endsWith('/heartbeat')) return json({ expired: false })
      if (path.endsWith('/materials')) return json([])
      if (path.endsWith('/questions')) return json([])
      if (path.endsWith('/diagnostics')) return json({ diagnostics: [] })
      if (path.endsWith('/active')) return json({ elapsedSeconds: 1 })
      return json([])
    },
  )
  return state
}

const submitFlow = async (page: Page) => {
  await page.getByRole('button', { name: '이 과제 제출' }).click()
  await page.getByRole('dialog').getByRole('button', { name: '제출', exact: true }).click()
  await expect(page.getByText('후속 질문', { exact: false }).first()).toBeVisible()
}

test('과제가 여러 개면 제목 대신 과제 1·2·3 탭이 나오고 누르면 그 과제로 이동한다', async ({ page }) => {
  await setup(page)
  await page.goto('/exam/201?mode=live')
  const nav = page.getByRole('navigation', { name: '과제' })
  await expect(nav.getByRole('button')).toHaveText(['과제 1', '과제 2', '과제 3'])
  await expect(nav.getByRole('button', { name: '과제 1' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('banner').getByText(TASKS[0].title)).toHaveCount(0)
  await nav.getByRole('button', { name: '과제 3' }).click()
  await expect(page).toHaveURL(/\/exam\/203\?mode=live/)
  await expect(page.getByRole('navigation', { name: '과제' }).getByRole('button', { name: '과제 3' })).toHaveAttribute(
    'aria-current',
    'page',
  )
})

test('실전 응시 화면의 로고는 홈으로 가는 링크가 아니다', async ({ page }) => {
  await setup(page)
  await page.goto('/exam/201?mode=live')
  await expect(page.getByTestId('logo-static')).toBeVisible()
  await expect(page.locator('header a[href="/"]')).toHaveCount(0)
})

test('과제가 하나면 탭 없이 제목을 보여 준다', async ({ page }) => {
  await setup(page, { tasks: [TASKS[0]] })
  await page.goto('/exam/201?mode=live')
  await expect(page.getByRole('banner').getByText(TASKS[0].title)).toBeVisible()
  await expect(page.getByRole('navigation', { name: '과제' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '제출', exact: true })).toBeVisible()
})

test('타이머는 과제 탭 개수나 제목 길이와 관계없이 같은 자리에 있다', async ({ page }) => {
  await setup(page, { tasks: [TASKS[0]] })
  await page.goto('/exam/201?mode=live')
  const timer = page.locator('[data-tour="timer"]')
  await expect(timer).toBeVisible()
  const single = await timer.boundingBox()
  await setup(page)
  await page.goto('/exam/202?mode=live')
  await expect(page.getByRole('navigation', { name: '과제' })).toBeVisible()
  const multi = await page.locator('[data-tour="timer"]').boundingBox()
  expect(Math.abs(multi!.x + multi!.width / 2 - (single!.x + single!.width / 2))).toBeLessThan(2)
  expect(Math.abs(multi!.y - single!.y)).toBeLessThan(1)
})

test('과제 하나를 제출하면 안 낸 다음 과제로 가고, 모두 내면 제출 완료 화면으로 간다', async ({ page }) => {
  const state = await setup(page)
  await page.goto('/exam/201?mode=live')
  await submitFlow(page)
  await page.getByRole('textbox').first().fill('답')
  await page.getByRole('button', { name: '완료하고 채점하기' }).click()
  await expect(page).toHaveURL(/\/exam\/202\?mode=live/)
  expect(state.submitted.has('t-a')).toBe(true)
  // 제출한 과제는 ✓ 이고 누를 수 없다
  const nav = page.getByRole('navigation', { name: '과제' })
  await expect(nav.getByRole('button', { name: /과제 1/ })).toBeDisabled()

  await submitFlow(page)
  await page.getByRole('textbox').first().fill('답')
  await page.getByRole('button', { name: '완료하고 채점하기' }).click()
  await expect(page).toHaveURL(/\/exam\/203\?mode=live/)

  await submitFlow(page)
  await page.getByRole('textbox').first().fill('답')
  await page.getByRole('button', { name: '완료하고 채점하기' }).click()
  await expect(page).toHaveURL(/\/exam\/203\/submitted$/)
})

test('언어를 바꾸면 확인창이 뜨고, 확인하면 서버에 알리고 파일을 다시 불러온다', async ({ page }) => {
  const state = await setup(page)
  await page.goto('/exam/201?mode=live')
  const group = page.getByRole('group', { name: '언어' })
  await expect(group.getByRole('button')).toHaveText(['Java', 'Python', 'C++'])
  await expect(group.getByRole('button', { name: 'Java' })).toHaveAttribute('aria-pressed', 'true')

  await group.getByRole('button', { name: 'Python' }).click()
  await expect(page.getByText('작성한 코드가 초기화됩니다')).toBeVisible()
  await page.getByRole('button', { name: '취소' }).click()
  expect(state.changed).toEqual([])

  await group.getByRole('button', { name: 'Python' }).click()
  await page.getByRole('button', { name: '바꾸기' }).click()
  await expect(group.getByRole('button', { name: 'Python' })).toHaveAttribute('aria-pressed', 'true')
  expect(state.changed).toEqual(['python'])
  await expect(page.getByText('// 초기 코드')).toBeVisible()
})

test('언어를 바꾸지 못하면 짧은 안내만 보이고 언어는 그대로다', async ({ page }) => {
  const state = await setup(page, { languageForbidden: true })
  await page.goto('/exam/201?mode=live')
  const group = page.getByRole('group', { name: '언어' })
  await group.getByRole('button', { name: 'Python' }).click()
  await page.getByRole('button', { name: '바꾸기' }).click()
  await expect(page.getByRole('alert').filter({ hasText: '언어를 바꾸지 못했어요' })).toContainText('실전 시험에서는 이용할 수 없습니다.')
  await expect(group.getByRole('button', { name: 'Java' })).toHaveAttribute('aria-pressed', 'true')
  expect(state.changed).toEqual([])
})

test('언어판이 없는 과제에는 언어 전환이 나오지 않는다', async ({ page }) => {
  await setup(page, { languages: ['java'] })
  await page.goto('/exam/201?mode=live')
  await expect(page.getByRole('button', { name: '빌드', exact: true })).toBeVisible()
  await expect(page.getByRole('group', { name: '언어' })).toHaveCount(0)
})

test('자가진단 응시 화면에는 언어 전환이 나오지 않는다', async ({ page }) => {
  const user = { id: 7, email: 'user@example.test', name: '응시자', role: 'USER', companyId: null, companyName: null, emailVerified: true }
  await page.addInitScript((u) => localStorage.setItem('pair.auth', JSON.stringify({ token: 't', user: u })), user)
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    (route) => {
      const path = new URL(route.request().url()).pathname
      const json = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) })
      if (path === '/api/auth/me') return json(user)
      if (path === '/api/credits') return json({ balance: 50 })
      if (path === '/api/attempts/301') {
        return json({
          attempt: {
            id: '301',
            taskId: 't-a',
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
          turns: [],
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
  await page.goto('/exam/301')
  await expect(page.getByRole('button', { name: '빌드', exact: true })).toBeVisible()
  await expect(page.getByRole('group', { name: '언어' })).toHaveCount(0)
})
