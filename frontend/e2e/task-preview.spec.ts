// 과제 미리보기(/console/tasks/:code/preview): 실제 응시 화면(RealExam)을 읽기 전용으로 띄운다.
// @shot 은 .shots/task-preview/ 에 미리보기와 실제 응시 화면 한 쌍씩 남긴다(저장소에는 올리지 않는다).
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './mock'

const J = (route: { fulfill: (o: { json: unknown }) => Promise<void> }, json: unknown) => route.fulfill({ json })
const def = (id: string, o: Record<string, unknown>) => ({
  id,
  type: 'dev',
  title: '쿠폰 할인 계산',
  minutes: 40,
  description: ['쿠폰 두 장을 겹쳐 쓸 때 할인액을 계산해요.'],
  requirements: ['만들 기능: `Coupon.apply(int price): int` — 할인가를 반환합니다'],
  notes: ['외부 라이브러리는 쓸 수 없어요'],
  followUps: ['왜 이렇게 풀었나요?'],
  openFile: 'src/Coupon.java',
  editableFile: null,
  d4Minutes: null,
  requiredHeadings: null,
  ...o,
})

async function previewSetup(page: Page, kind: 'dev' | 'biz', langs: string[] = ['java', 'python', 'cpp']) {
  await mockApi(page)
  const sent: string[] = []
  await page.route(
    (u) => u.pathname.startsWith('/api/'),
    async (route) => {
      const req = route.request()
      const p = new URL(req.url()).pathname
      if (req.method() !== 'GET') sent.push(`${req.method()} ${p}`)
      if (kind === 'dev') {
        if (p.endsWith('/variants')) {
          const ids: Record<string, string> = { java: 'A1', python: 'A1py', cpp: 'A1cpp' }
          return J(
            route,
            langs.map((l) => ({ id: ids[l], language: l })),
          )
        }
        if (p === '/api/console/tasks/A1')
          return J(route, {
            summary: { id: 'A1', type: 'dev', title: '쿠폰 할인 계산', minutes: 40, usage: 'SELF', status: 'HIDDEN', track: 'DEV' },
            definition: def('A1', {}),
          })
        if (p === '/api/console/tasks/A1py')
          return J(route, {
            summary: { id: 'A1py', type: 'dev', title: '쿠폰 할인 계산', minutes: 40, usage: 'SELF', status: 'OPEN', track: 'DEV' },
            definition: def('A1py', { openFile: 'src/coupon.py' }),
          })
        if (p === '/api/console/tasks/A1cpp')
          return J(route, {
            summary: { id: 'A1cpp', type: 'dev', title: '쿠폰 할인 계산', minutes: 40, usage: 'SELF', status: 'OPEN', track: 'DEV' },
            definition: def('A1cpp', { openFile: 'src/coupon.cpp' }),
          })
        if (p === '/api/console/tasks/A1cpp/files')
          return J(route, [{ path: 'src/coupon.cpp', visibility: 'VISIBLE', content: 'int apply(int price) { return price; }' }])
        if (p === '/api/console/tasks/A1/files')
          return J(route, [
            { path: 'src/Coupon.java', visibility: 'VISIBLE', content: 'class Coupon {\n  int apply(int price) { return price; }\n}' },
            { path: 'test/CouponHidden.java', visibility: 'HIDDEN', content: '숨은 테스트' },
          ])
        if (p === '/api/console/tasks/A1py/files')
          return J(route, [{ path: 'src/coupon.py', visibility: 'VISIBLE', content: 'def apply(price):\n    return price\n' }])
        if (p.endsWith('/materials')) return J(route, [])
      } else {
        if (p === '/api/console/tasks/B1')
          return J(route, {
            summary: { id: 'B1', type: 'biz', title: '요금제 개편안 손익 비교', minutes: 40, usage: 'SELF', status: 'OPEN', track: 'BIZ' },
            definition: def('B1', { type: 'biz', title: '요금제 개편안 손익 비교', openFile: '보고서.md', editableFile: '보고서.md' }),
          })
        if (p === '/api/console/tasks/B1/files') return J(route, [{ path: '보고서.md', visibility: 'VISIBLE', content: '# 보고서\n' }])
        if (p === '/api/console/tasks/B1/materials')
          return J(route, [{ path: '자료/요금표.pdf', mimeType: 'application/pdf', sizeBytes: 1000, pages: 3 }])
        if (p === '/api/console/tasks/B1/questions')
          return J(route, [
            {
              id: 1,
              seq: 1,
              type: 'SINGLE',
              content: '손익이 가장 큰 요금제는?',
              points: 5,
              choices: [
                { id: 11, seq: 1, content: 'A', correct: true },
                { id: 12, seq: 2, content: 'B', correct: false },
              ],
              answers: [],
              sources: [],
            },
          ])
      }
      return route.fallback()
    },
  )
  return sent
}

test('개발 과제 미리보기: 응시 화면 틀, 막힌 버튼, 언어 선택', async ({ page }) => {
  const sent = await previewSetup(page, 'dev')
  await page.goto('/console/tasks/A1/preview')
  await expect(page.getByRole('note')).toContainText('미리보기')
  await expect(page.getByRole('timer')).toHaveText('00:40:00')
  await expect(page.getByRole('button', { name: '제출' })).toBeDisabled()
  await expect(page.getByRole('button', { name: '테스트 실행' })).toBeDisabled()
  await expect(page.getByRole('button', { name: '빌드', exact: true })).toHaveAttribute('title', '미리보기')
  await expect(page.locator('#chat-input')).toBeDisabled()
  await expect(page.getByText('AI ASSISTANT')).toBeVisible()
  await expect(page.locator('.cm-content').first()).toContainText('class Coupon')
  // 응시자가 못 보는 파일은 탐색기에도 없다
  await page
    .getByRole('button', { name: /파일|EXPLORER|탐색기/ })
    .first()
    .click()
    .catch(() => undefined)
  await expect(page.getByText('CouponHidden')).toHaveCount(0)
  // 언어 선택: 고르면 그 언어판 파일이 보인다
  const pick = page.getByRole('group', { name: '미리볼 언어' })
  await expect(pick.getByRole('button')).toHaveText(['Java', 'Python', 'C++'])
  await pick.getByRole('button', { name: 'Python' }).click()
  await expect(page.locator('.cm-content').first()).toContainText('def apply')
  await pick.getByRole('button', { name: 'C++' }).click()
  await expect(page.locator('.cm-content').first()).toContainText('int apply')
  expect(sent.filter((s) => !s.includes('/api/auth') && !s.includes('/api/credits'))).toEqual([])
})

test('응시 모습 전환: 자가진단과 실전 응시, URL 유지, 요청 없음', async ({ page }) => {
  const sent = await previewSetup(page, 'dev')
  await page.goto('/console/tasks/A1/preview')
  const modes = page.getByRole('group', { name: '미리볼 응시 모습' })
  await expect(modes.getByRole('button')).toHaveText(['자가진단', '실전 응시'])
  // 기본은 과제 용도(SELF → 자가진단): 카메라 자리 없음
  await expect(modes.getByRole('button', { name: '자가진단' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('preview-cam-slot')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '전체 화면 시작' })).toHaveCount(0)
  // 실전 응시로 바꾸면 감독 자리만 보이고, 주소에 mode 가 남는다
  await modes.getByRole('button', { name: '실전 응시' }).click()
  await expect(modes.getByRole('button', { name: '실전 응시' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page).toHaveURL(/mode=live/)
  await expect(page.getByTestId('preview-cam-slot')).toBeVisible()
  await expect(page.getByRole('button', { name: '전체 화면 시작' })).toBeDisabled()
  await expect(page.getByRole('button', { name: '제출' })).toBeDisabled()
  // 언어판을 바꿔도 모드 유지, 새로고침해도 유지
  await page.getByRole('group', { name: '미리볼 언어' }).getByRole('button', { name: 'Python' }).click()
  await expect(page.locator('.cm-content').first()).toContainText('def apply')
  await expect(modes.getByRole('button', { name: '실전 응시' })).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(page.getByTestId('preview-cam-slot')).toBeVisible()
  await modes.getByRole('button', { name: '자가진단' }).click()
  await expect(page.getByTestId('preview-cam-slot')).toHaveCount(0)
  expect(sent.filter((s) => !s.includes('/api/auth') && !s.includes('/api/credits'))).toEqual([])
})

test('언어판이 빠진 개발 과제: 그 칸은 비활성 "없음"으로 보인다 (검수 대기 과제)', async ({ page }) => {
  await previewSetup(page, 'dev', ['java', 'python'])
  await page.goto('/console/tasks/A1/preview')
  const pick = page.getByRole('group', { name: '미리볼 언어' })
  await expect(pick.getByRole('button')).toHaveCount(3)
  const cpp = pick.getByRole('button', { name: /C\+\+/ })
  await expect(cpp).toBeDisabled()
  await expect(cpp).toContainText('없음')
  await expect(pick.getByRole('button', { name: 'Python' })).toBeEnabled()
})

test('비개발 과제 미리보기: 문항과 자료 PDF 목록, 저장 요청은 가지 않는다', async ({ page }) => {
  const sent = await previewSetup(page, 'biz')
  await page.goto('/console/tasks/B1/preview')
  await expect(page.getByRole('note')).toContainText('미리보기')
  await expect(page.getByRole('button', { name: '제출' })).toBeDisabled()
  await expect(page.getByRole('group', { name: '미리볼 언어' })).toHaveCount(0)
  await page.getByRole('button', { name: /문항 풀기/ }).click()
  await page.getByText('A', { exact: true }).first().click()
  await expect(page.getByText('1/1 문항 답함')).toBeVisible()
  await page.waitForTimeout(1500)
  expect(sent.filter((s) => !s.includes('/api/auth') && !s.includes('/api/credits'))).toEqual([])
})

test('@shot 미리보기 화면', async ({ page }, info) => {
  for (const kind of ['dev', 'biz'] as const) {
    await previewSetup(page, kind)
    await page.goto(`/console/tasks/${kind === 'dev' ? 'A1' : 'B1'}/preview`)
    await expect(page.getByRole('timer')).toBeVisible()
    await page.waitForTimeout(800)
    await page.screenshot({ path: `.shots/task-preview/${kind}-preview-${info.project.name}.png` })
  }
})

// 비교용: 같은 과제를 실제 응시 화면(/exam/:id)으로 띄운 스크린샷
test('@shot 실제 응시 화면', async ({ page }, info) => {
  const user = { id: 7, email: 'user@example.test', name: '응시자', role: 'USER', companyId: null, companyName: null, emailVerified: true }
  await page.addInitScript((u) => localStorage.setItem('pair.auth', JSON.stringify({ token: 't', user: u })), user)
  await page.route(
    (u) => u.pathname.startsWith('/api/'),
    (route) => {
      const p = new URL(route.request().url()).pathname
      const biz = p.startsWith('/api/attempts/102')
      if (p === '/api/auth/me') return J(route, user)
      if (p === '/api/credits') return J(route, { balance: 50 })
      if (/^\/api\/attempts\/10[12]$/.test(p))
        return J(route, {
          attempt: {
            id: biz ? '102' : '101',
            taskId: 'x',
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
          task: biz
            ? def('B1', { type: 'biz', title: '요금제 개편안 손익 비교', openFile: '보고서.md', editableFile: '보고서.md' })
            : def('A1', {}),
          files: [biz ? '보고서.md' : 'src/Coupon.java'],
          turns: [],
          chatMaxChars: 1000,
          elapsedSeconds: 0,
        })
      if (p.endsWith('/file'))
        return J(route, {
          path: biz ? '보고서.md' : 'src/Coupon.java',
          content: biz ? '# 보고서' : 'class Coupon { int apply(int price) { return price; } }',
        })
      if (p.endsWith('/materials'))
        return J(route, biz ? [{ path: '자료/요금표.pdf', mimeType: 'application/pdf', sizeBytes: 1000, pages: 3 }] : [])
      if (p.endsWith('/questions'))
        return J(
          route,
          biz
            ? [
                {
                  id: 1,
                  seq: 1,
                  type: 'SINGLE',
                  content: '손익이 가장 큰 요금제는?',
                  points: 5,
                  choices: [
                    { id: 11, seq: 1, content: 'A' },
                    { id: 12, seq: 2, content: 'B' },
                  ],
                  answer: null,
                },
              ]
            : [],
        )
      return J(route, [])
    },
  )
  for (const [id, kind] of [
    ['101', 'dev'],
    ['102', 'biz'],
  ]) {
    await page.goto(`/exam/${id}`)
    await expect(page.getByRole('timer')).toBeVisible()
    await page.waitForTimeout(800)
    await page.screenshot({ path: `.shots/task-preview/${kind}-exam-${info.project.name}.png` })
  }
})
