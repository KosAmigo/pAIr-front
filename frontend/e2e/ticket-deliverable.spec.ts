// 응시 화면: 개발 업무 티켓 카드(체크, 연결된 자료, 기술 메모)와 비개발 산출물 머리(회신 메일). 칸이 없으면 옛 화면.
import { expect, test, type Page } from '@playwright/test'

const USER = { id: 7, email: 'user@example.test', name: '응시자', role: 'USER', companyId: null, companyName: null, emailVerified: true }

const TICKET = {
  key: 'PAY-142',
  title: '월 정산 금액이 음수로 나옵니다',
  status: '진행 중',
  priority: '높음',
  requester: '김팀장',
  assignee: '응시자',
  due: '12월 10일',
  background: ['정산 담당자가 쿠폰을 쓴 주문에서 음수 금액을 발견했습니다.'],
  acceptance: ['금액이 0 아래로 내려가지 않는다', '쿠폰 두 장을 겹쳐도 같은 규칙이다'],
  links: ['docs/spec.md', 'docs/없는파일.md'],
}
const REQUIREMENTS = ['입력 형식: 한 줄에 명령 하나', '출력 형식: 명령마다 한 줄']

async function setup(page: Page, task: Record<string, unknown>, files: string[], content: Record<string, string>) {
  await page.addInitScript((u) => localStorage.setItem('pair.auth', JSON.stringify({ token: 't', user: u })), USER)
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const req = route.request()
      const path = new URL(req.url()).pathname
      const json = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) })
      if (path === '/api/auth/me') return json(USER)
      if (path === '/api/credits') return json({ balance: 50 })
      if (path === '/api/attempts/201') {
        return json({
          attempt: {
            id: '201',
            taskId: 't1',
            provider: 'openai',
            model: 'm',
            startedAt: '2026-12-03T00:00:00Z',
            submittedAt: null,
            followupsDoneAt: null,
            firstValidAt: null,
            status: 'SOLVING',
            followUpAnswers: [],
            error: null,
            followUpQuestions: null,
          },
          task,
          files,
          turns: [],
          chatMaxChars: 1000,
          elapsedSeconds: 60,
        })
      }
      if (path === '/api/attempts/201/file' && req.method() === 'GET') {
        const p = new URL(req.url()).searchParams.get('path') ?? ''
        return json({ path: p, content: content[p] ?? '' })
      }
      if (path === '/api/attempts/201/file') return json({ saved: true })
      return json([])
    },
  )
}

const base = { id: 't1', minutes: 40, followUps: ['왜 그렇게 했나요?'], notes: [], requiredHeadings: [] }

test('개발 티켓: 머리 한 줄, 완료 조건 체크 저장, 연결된 자료 열기, 기술 메모 펼치기', async ({ page }) => {
  await setup(
    page,
    {
      ...base,
      type: 'dev',
      title: '정산',
      description: ['옛 설명'],
      requirements: REQUIREMENTS,
      openFile: 'src/A.java',
      editableFile: null,
      ticket: TICKET,
    },
    ['src/A.java', 'docs/spec.md'],
    { 'docs/spec.md': '# 정산 규칙', 'src/A.java': 'class A {}' },
  )
  await page.goto('/exam/201')
  const card = page.getByTestId('ticket-card')
  await expect(card.getByTestId('ticket-key')).toHaveText('PAY-142')
  await expect(card.getByRole('heading', { name: '월 정산 금액이 음수로 나옵니다' })).toBeVisible()
  await expect(card.getByTestId('ticket-status')).toHaveText('진행 중')
  await expect(card.getByTestId('ticket-priority')).toContainText('높음')
  await expect(card.getByTestId('ticket-meta')).toContainText('김팀장')
  await expect(card).toContainText('음수 금액을 발견했습니다')
  await expect(page.getByText('옛 설명')).toHaveCount(0)

  const first = card.getByRole('checkbox', { name: '금액이 0 아래로 내려가지 않는다' })
  await card.getByText('금액이 0 아래로 내려가지 않는다').click()
  await expect(first).toBeChecked()
  await page.reload()
  await expect(page.getByTestId('ticket-card').getByRole('checkbox', { name: '금액이 0 아래로 내려가지 않는다' })).toBeChecked()
  await expect(page.getByTestId('ticket-card').getByRole('checkbox', { name: '쿠폰 두 장을 겹쳐도 같은 규칙이다' })).not.toBeChecked()

  const links = page.getByTestId('ticket-links')
  await expect(links.getByRole('button', { name: /없는파일/ })).toBeDisabled()
  await links.getByRole('button', { name: /docs\/spec\.md/ }).click()
  await expect(page.getByRole('tab', { name: /spec\.md/ })).toHaveAttribute('aria-selected', 'true')

  // 기술 메모는 별도 탭: 접기 버튼 없이 티켓 안 링크나 왼쪽 탭으로 바로 열림
  await expect(page.getByTestId('ticket-tech-memo')).toHaveCount(0)
  await card.getByRole('button', { name: /기술 메모 보기/ }).click()
  await expect(page.getByTestId('ticket-tech-memo')).toContainText('입력 형식')
  await expect(page.getByTestId('ticket-tech-memo')).toContainText('출력 형식')
  await expect(page.getByTestId('ticket-card')).toHaveCount(0)
})

test('개발 왼쪽 탭 순서: 과제, 파일 탐색기, 기술 메모(비개발 문항 탭도 과제, 파일 탐색기 다음)', async ({ page }) => {
  await setup(
    page,
    {
      ...base,
      type: 'dev',
      title: '정산',
      description: [],
      requirements: REQUIREMENTS,
      openFile: 'src/A.java',
      editableFile: null,
      ticket: TICKET,
    },
    ['src/A.java'],
    { 'src/A.java': 'class A {}' },
  )
  await page.goto('/exam/201')
  const rail = page.getByRole('navigation', { name: '응시 도구' })
  await expect(page.getByTestId('ticket-card')).toBeVisible()
  const names = await rail.getByRole('button').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
  expect(names.slice(0, 3)).toEqual(['과제 패널 접기', '파일 탐색기', '기술 메모'])
  await rail.getByRole('button', { name: '기술 메모' }).click()
  await expect(page.getByTestId('ticket-tech-memo')).toContainText('입력 형식')
})

const noPageScroll = (page: Page) =>
  page.evaluate(() => {
    const el = document.scrollingElement!
    return { top: el.scrollTop, over: el.scrollHeight - el.clientHeight }
  })

test('응시 화면은 티켓 체크, 기술 메모, 링크, 넓게 보기 뒤에도 페이지가 스크롤되지 않는다', async ({ page }) => {
  const longTicket = {
    ...TICKET,
    background: ['긴 배경 문장입니다. '.repeat(12), '두 번째 문단입니다.'],
    acceptance: Array.from({ length: 14 }, (_, i) => `완료 조건 ${i + 1}번을 만족한다`),
  }
  await setup(
    page,
    {
      ...base,
      type: 'dev',
      title: '정산',
      description: [],
      requirements: REQUIREMENTS,
      openFile: 'src/A.java',
      editableFile: null,
      ticket: longTicket,
    },
    ['src/A.java', 'docs/spec.md'],
    { 'docs/spec.md': '# 정산 규칙', 'src/A.java': 'class A {}' },
  )
  await page.goto('/exam/201')
  const card = page.getByTestId('ticket-card')
  await card.getByText('완료 조건 14번을 만족한다').click()
  expect(await noPageScroll(page)).toEqual({ top: 0, over: expect.any(Number) })
  expect((await noPageScroll(page)).over).toBeLessThanOrEqual(0)
  await card.getByRole('button', { name: '더 보기' }).click()
  await page
    .getByTestId('ticket-links')
    .getByRole('button', { name: /docs\/spec\.md/ })
    .click()
  const s = await noPageScroll(page)
  expect(s.top).toBe(0)
  expect(s.over).toBeLessThanOrEqual(0)

  // 넓게 보기: 창 안에서 체크해도 페이지는 그대로, Esc 로 닫힘
  await card.getByRole('button', { name: '넓게 보기' }).click()
  const wide = page.getByRole('dialog', { name: '업무 티켓 넓게 보기' })
  await expect(wide).toBeVisible()
  await expect(wide.getByTestId('ticket-tech-memo-wide')).toContainText('입력 형식')
  await wide.getByText('완료 조건 13번을 만족한다').click()
  await expect(wide.getByRole('checkbox', { name: '완료 조건 13번을 만족한다' })).toBeChecked()
  const w = await noPageScroll(page)
  expect(w.top).toBe(0)
  expect(w.over).toBeLessThanOrEqual(0)
  await page.keyboard.press('Escape')
  await expect(wide).toHaveCount(0)
  await expect(card.getByRole('checkbox', { name: '완료 조건 13번을 만족한다' })).toBeChecked()
})

test('개발 과제에 ticket 이 없으면 옛 화면 그대로', async ({ page }) => {
  await setup(
    page,
    {
      ...base,
      type: 'dev',
      title: '정산',
      description: ['옛 설명'],
      requirements: REQUIREMENTS,
      openFile: 'src/A.java',
      editableFile: null,
    },
    ['src/A.java'],
    { 'src/A.java': 'class A {}' },
  )
  await page.goto('/exam/201')
  await expect(page.getByText('옛 설명')).toBeVisible()
  await expect(page.getByTestId('ticket-card')).toHaveCount(0)
})

test('비개발 회신 메일: 형태 머리와 메일 머리 세 줄, 본문 편집', async ({ page }) => {
  await setup(
    page,
    {
      ...base,
      type: 'biz',
      title: '일정 회신',
      description: ['설명'],
      requirements: [],
      openFile: 'reply.md',
      editableFile: 'reply.md',
      deliverable: { kind: 'MAIL_REPLY', file: 'reply.md', mail: { to: '김팀장', cc: '', subject: 'Re: 12월 일정 문의' } },
    },
    ['reply.md'],
    { 'reply.md': '안녕하세요' },
  )
  await page.goto('/exam/201')
  await expect(page.getByTestId('deliverable-kind')).toHaveText('회신 메일')
  await expect(page.getByTestId('mail-to')).toHaveText('김팀장')
  await expect(page.getByTestId('mail-cc')).toHaveText('없음')
  await expect(page.getByTestId('mail-subject')).toHaveText('Re: 12월 일정 문의')
  // md 는 기본이 보기 모드: 먼저 본문이 보이고, 편집으로 바꾸면 에디터가 나온다
  await expect(page.getByTestId('exam-md-view')).toContainText('안녕하세요')
  await page.getByRole('group', { name: '마크다운 보기 방식' }).getByRole('button', { name: '편집' }).click()
  const body = page.getByRole('textbox', { name: /reply\.md 편집기/ })
  await expect(body).toHaveValue('안녕하세요')
  await body.fill('본문을 고쳤습니다')
  await expect(body).toHaveValue('본문을 고쳤습니다')
})

test('비개발 deliverable 이 없으면 형태 머리 없이 그대로', async ({ page }) => {
  await setup(
    page,
    { ...base, type: 'biz', title: '기획', description: ['설명'], requirements: [], openFile: 'plan.md', editableFile: 'plan.md' },
    ['plan.md'],
    { 'plan.md': '# 기획안' },
  )
  await page.goto('/exam/201')
  await page.getByRole('group', { name: '마크다운 보기 방식' }).getByRole('button', { name: '편집' }).click()
  await expect(page.getByRole('textbox', { name: /plan\.md 편집기/ })).toBeVisible()
  await expect(page.getByTestId('deliverable-head')).toHaveCount(0)
})

test('비개발 의사결정 메모는 메일 머리 없이 형태 머리만', async ({ page }) => {
  await setup(
    page,
    {
      ...base,
      type: 'biz',
      title: '결정',
      description: ['설명'],
      requirements: [],
      openFile: 'memo.md',
      editableFile: 'memo.md',
      deliverable: { kind: 'DECISION_MEMO', file: 'memo.md', mail: null },
    },
    ['memo.md'],
    { 'memo.md': '## 결정' },
  )
  await page.goto('/exam/201')
  await expect(page.getByTestId('deliverable-kind')).toHaveText('의사결정 메모')
  await expect(page.getByTestId('mail-head')).toHaveCount(0)
})
