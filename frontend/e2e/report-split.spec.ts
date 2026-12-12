// 리포트 나누기: 자가진단은 코칭(응시자 본인), 실전은 평가 문서(기업 담당자), 응시자 요약과 회차 토글.
// 서버 응답은 가짜로 넣는다. coaching 이나 evaluation 이 없을 때는 기존 리포트로 돌아가는지도 본다.
import { expect, test, type Page } from '@playwright/test'
import type { AuthUser } from '../src/auth/auth'
import type { Coaching, Evaluation, Report } from '../src/api'
import { mockApi } from './mock'

const USER: AuthUser = {
  id: 7,
  email: 'user@example.test',
  name: '응시자',
  role: 'USER',
  companyId: null,
  companyName: null,
  emailVerified: true,
  passwordChangeRequired: false,
  nickname: '코딩왕',
  rankingPublic: true,
}
const MANAGER: AuthUser = {
  id: 2,
  email: 'manager@example.test',
  name: '매니저',
  role: 'MANAGER',
  companyId: 1,
  companyName: '회사',
  emailVerified: true,
  passwordChangeRequired: false,
}

const KEYS: [string, string, number][] = [
  ['usage', 'AI 활용력', 20],
  ['control', 'AI 통제력', 15],
  ['decomposition', '문제 분해력', 10],
  ['delegation', '위임 판단력', 10],
  ['delivery', 'AI 결과 도출력', 30],
  ['potential', '성과 잠재력', 15],
]
const REPORT: Report = {
  version: 2,
  total: 72,
  max: 100,
  attemptId: '101',
  taskId: 'order-deadlock',
  taskTitle: '주문 처리 장애 원인 분석',
  taskType: 'dev',
  assistant: 'gpt-5-mini',
  judgeModel: 'claude-sonnet-5-5',
  startedAt: '2026-11-30T03:00:00Z',
  submittedAt: '2026-11-30T03:45:00Z',
  durationSec: 2700,
  chatTurns: 3,
  firstValidMinutes: 20,
  items: KEYS.map(([key, name, max], i) => ({ key, name, max, score: max - i, checks: [] })) as Report['items'],
  summary: { strength: '질문마다 목표를 적었어요.', weakness: 'AI 코드를 실행하지 않았어요.', next: '실행 결과와 맞춰 보세요.' },
  notes: [],
  tokens: {},
  transcript: [
    { turn: 1, role: 'user', time: '03:01', text: '주문 취소 로직을 설명해 줘' },
    { turn: 2, role: 'ai', time: '03:02', text: '취소 이벤트가 두 번 오면 재고가 두 번 복구됩니다' },
    { turn: 3, role: 'user', time: '03:03', text: '그대로 붙여 넣을게' },
  ] as unknown as Report['transcript'],
}

const COACHING: Coaching = {
  grow: [
    {
      competency: 'control',
      reason: 'AI가 준 코드를 실행해 보기 전에 제출했어요.',
      practice: ['AI 답을 받으면 먼저 실행해 본다', '틀린 부분을 AI에게 되짚어 묻는다', '제출 전에 사례를 한 번 더 돌린다'],
      tasks: [
        { code: 'A1', title: '쿠폰 할인 계산', track: 'DEV', minutes: 40, origin: 'LIVE_RETIRED' },
        { code: 'B1', title: '요금제 개편안 손익 비교', track: 'BIZ', minutes: 30, origin: null },
      ],
    },
  ],
  items: [
    { competency: 'usage', did: '질문마다 목표를 적었어요.', why: '목표가 있으면 답이 정확해져요.', next: '관련 자료도 같이 붙여 보세요.' },
  ],
  rating: { before: 1000, after: 1042, tier: 'GOLD', tierBefore: 'SILVER' },
  history: [
    { attemptId: '90', taskTitle: '이전 과제', finishedAt: '2026-11-20T00:00:00Z', scores: { usage: 12, control: 6 } },
    { attemptId: '95', taskTitle: '그 다음 과제', finishedAt: '2026-11-25T00:00:00Z', scores: { usage: 15, control: 9 } },
  ],
}

async function selfSetup(page: Page, coaching: Coaching | null | undefined) {
  await mockApi(page, USER)
  await page.route('**/api/credits', (route) => route.fulfill({ json: { balance: 100 } }))
  await page.route(
    (url) => url.pathname === '/api/attempts/101/report',
    (route) => route.fulfill({ json: { status: 'DONE', error: null, report: REPORT, ...(coaching === undefined ? {} : { coaching }) } }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts/101/rating',
    (route) => route.fulfill({ json: { status: 'NOT_RATED' } }),
  )
  await page.goto('/report/101')
  await expect(page.getByText('주문 처리 장애 원인 분석').first()).toBeVisible()
}

test('자가진단 리포트: 코칭이 있으면 기를 역량, 티어 변화, 세 줄 피드백, 지난 응시 비교가 나온다', async ({ page }) => {
  await selfSetup(page, COACHING)
  const grow = page.getByRole('region', { name: '다음에 기를 역량' })
  await expect(grow).toContainText('AI 통제력')
  await expect(grow).toContainText('실행해 보기 전에 제출')
  await expect(grow.getByRole('checkbox')).toHaveCount(3)
  await grow.getByRole('checkbox', { name: /먼저 실행해 본다/ }).check()
  await expect(grow).toContainText('1/3')
  await expect(grow.getByTestId('origin-badge')).toHaveCount(1)
  await expect(grow.getByRole('link', { name: /쿠폰 할인 계산 바로 도전/ })).toHaveAttribute('href', '/exam/new?task=A1')

  const tier = page.locator('section').filter({ has: page.getByRole('heading', { name: '이번 응시로 달라진 점' }) })
  await expect(tier).toContainText('골드')
  await expect(tier).toContainText('+42')
  await expect(tier).toContainText('골드 티어로 올랐어요')

  const feedback = page.getByRole('region', { name: '역량별 피드백' })
  await expect(feedback).toContainText('이렇게 했어요')
  await expect(feedback).toContainText('이게 중요한 이유')
  await expect(feedback).toContainText('다음엔 이렇게')
  await expect(feedback).toContainText('관련 자료도 같이 붙여 보세요.')
  const more = feedback.getByRole('button', { name: '자세히 보기' }).first()
  await expect(more).toHaveAttribute('aria-expanded', 'false')
  await more.click()
  await expect(more).toHaveAttribute('aria-expanded', 'true')

  const history = page.locator('section').filter({ has: page.getByRole('heading', { name: /지난 응시 2번과 비교/ }) })
  await expect(history).toContainText('AI 활용력')
  await expect(history).toContainText('+5')
  // 3줄 요약은 맨 위에 짧게 남는다
  await expect(page.getByRole('heading', { name: '3줄 요약' })).toBeVisible()
})

test('자가진단 리포트: 모션 줄이기에서도 티어 배지가 바로 보인다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await selfSetup(page, COACHING)
  await expect(page.getByText('골드', { exact: true }).first()).toBeVisible()
})

test('자가진단 리포트: coaching 이 null 이면 코칭 블록만 빠지고 기존 리포트가 나온다', async ({ page }) => {
  await selfSetup(page, null)
  await expect(page.getByRole('region', { name: '다음에 기를 역량' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '이번 응시로 달라진 점' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: '역량별 피드백' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '항목별 점수와 감점 내역' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '3줄 요약' })).toBeVisible()
})

test('자가진단 리포트: 칸이 일부만 있어도 있는 칸만 그린다', async ({ page }) => {
  await selfSetup(page, { grow: [{ competency: 'delivery', reason: '끝까지 돌려 보지 못했어요.' }] })
  const grow = page.getByRole('region', { name: '다음에 기를 역량' })
  await expect(grow).toContainText('AI 결과 도출력')
  await expect(grow.getByRole('checkbox')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '이번 응시로 달라진 점' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '항목별 점수와 감점 내역' })).toBeVisible()
})

const EVALUATION: Evaluation = {
  total: 72,
  percentile: 92,
  rank: 3,
  of: 40,
  focus: { key: 'ACCURACY', label: '정확성 중심', competencies: ['control'] },
  focusScores: { control: 11 },
  strengths: ['요구사항을 먼저 정리한 뒤 AI에게 물었다', '두 번째 강점'],
  risks: ['AI 코드를 실행하지 않고 제출했다'],
  items: [
    {
      competency: 'control',
      score: 11,
      max: 15,
      agreement: 'SPLIT',
      evidence: [{ turn: 2, quote: '취소 이벤트가 두 번 오면 재고가 두 번 복구됩니다' }],
    },
    { competency: 'usage', score: 18, max: 20, agreement: 'AGREE', evidence: [{ turn: 1, quote: '주문 취소 로직을 설명해 줘' }] },
  ],
  hiddenFlawCaught: false,
  proctor: { total: 5, byType: { TAB_HIDDEN: 4, PASTE: 1 } },
  timeUsedSec: 2700,
  timeLimitSec: 3600,
  autoSubmitted: false,
}

async function consoleSetup(page: Page, evaluation: Evaluation | null | undefined) {
  await mockApi(page, MANAGER)
  const session = {
    id: 7,
    companyId: 1,
    title: '실전 시험',
    startsAt: '2026-11-25T01:00:00Z',
    endsAt: '2026-11-25T03:00:00Z',
    proctoring: false,
    phase: 'ENDED',
    taskIds: ['T1'],
    participants: 1,
    entered: 1,
    submitted: 1,
    canceledAt: null,
    unreviewedEvents: 0,
    createdAt: '2026-11-01T00:00:00Z',
  }
  const participant = {
    id: 21,
    name: '김응시',
    email: 'kim@example.test',
    inviteStatus: 'SENT',
    inviteError: null,
    invitedAt: '2026-11-19T00:00:00Z',
    remindedAt: null,
    enteredAt: '2026-11-25T01:00:30Z',
    startedAt: '2026-11-25T01:01:00Z',
    submittedAt: '2026-11-25T01:50:00Z',
    attempts: { T1: '101' },
    linkExpired: false,
  }
  await page.route(
    (url) => url.pathname.startsWith('/api/console/sessions/7'),
    (route) => {
      const path = new URL(route.request().url()).pathname.replace('/api/console/sessions/7', '')
      const json = (data: unknown) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(data) })
      if (path === '') return json({ session, serverNow: '2026-11-25T04:00:00Z', closedAt: null, participants: [participant] })
      if (path === '/retention')
        return json({
          expiresAt: '2026-12-25T00:00:00Z',
          extensionsUsed: 0,
          maxExtensions: 2,
          extensionDays: 7,
          canExtend: true,
          history: [],
        })
      return json([])
    },
  )
  await page.route(
    (url) => url.pathname === '/api/attempts/101/report',
    (route) =>
      route.fulfill({ json: { status: 'DONE', error: null, report: REPORT, ...(evaluation === undefined ? {} : { evaluation }) } }),
  )
  await page.goto('/console/sessions/7/attempts/21')
}

test('콘솔 실전 리포트: 평가가 있으면 실전 평가 문서 모양으로 나온다', async ({ page }) => {
  await consoleSetup(page, EVALUATION)
  await expect(page.getByText('LIVE EVALUATION REPORT')).toBeVisible()
  await expect(page.getByTestId('eval-position')).toHaveText('40명 중 3위, 상위 8%')
  const head = page.locator('section').filter({ has: page.getByRole('heading', { name: '평가 요약' }) })
  await expect(head).toContainText('정확성 중심')
  await expect(head).toContainText('요구사항을 먼저 정리한 뒤 AI에게 물었다')
  await expect(head).not.toContainText('두 번째 강점')
  await expect(head).toContainText('AI 코드를 실행하지 않고 제출했다')

  const table = page.getByRole('table', { name: /역량별 점수/ })
  await expect(table).toContainText('판정 엇갈림')
  await expect(table.getByRole('row', { name: /AI 통제력/ })).toContainText('11 / 15')
  await table.getByRole('button', { name: '대화 2번째 턴으로 이동' }).click()
  await expect(page.locator('#turn-2')).toBeInViewport()
  await expect(page.locator('#turn-2')).toHaveClass(/ring-brand/)

  await expect(page.getByTestId('eval-hidden')).toHaveText('찾지 못함')
  await expect(page.getByTestId('eval-proctor-total')).toHaveText('총 5건')
  await expect(page.getByText('탭 전환')).toBeVisible()
  await expect(page.getByTestId('eval-time')).toHaveText('45분 / 60분')
  await expect(page.getByText('직접 제출함')).toBeVisible()

  // 코칭 문구는 없다
  await expect(page.getByRole('heading', { name: '3줄 요약' })).toHaveCount(0)
  await expect(page.getByText('다음에 해 볼 것')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '다음에 기를 역량' })).toHaveCount(0)
})

test('콘솔 실전 리포트: 자동 제출은 그렇게 표시한다', async ({ page }) => {
  await consoleSetup(page, { ...EVALUATION, autoSubmitted: true, timeUsedSec: 3600 })
  await expect(page.getByText('제한 시간이 끝나 자동 제출됨')).toBeVisible()
})

test('콘솔 응시 상세: evaluation 이 null 이면 기존 리포트 내용으로 보인다', async ({ page }) => {
  await consoleSetup(page, null)
  await expect(page.getByText('주문 처리 장애 원인 분석').first()).toBeVisible()
  await expect(page.getByText('LIVE EVALUATION REPORT')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '평가 요약' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '항목별 점수와 감점 내역' })).toBeVisible()
})

test('실전 응시자 제출 화면: 요약이 오면 역량별 강점만, 없으면 그대로', async ({ page }) => {
  await mockApi(page, USER)
  await page.route('**/api/credits', (route) => route.fulfill({ json: { balance: 100 } }))
  await page.route(
    (url) => url.pathname === '/api/attempts/101',
    (route) =>
      route.fulfill({
        json: {
          attempt: { id: '101', startedAt: '2026-11-30T03:00:00Z', submittedAt: '2026-11-30T03:45:00Z' },
          task: { title: '주문 처리 장애 원인 분석' },
        },
      }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts/101/summary',
    (route) =>
      route.fulfill({
        json: {
          summary: [
            { competency: 'control', strength: 'AI 답을 실행해 확인했어요.' },
            { competency: 'usage', strength: '질문이 구체적이었어요.' },
          ],
        },
      }),
  )
  await page.goto('/exam/101/submitted')
  const box = page.getByRole('region', { name: '결과 요약' })
  await expect(box).toContainText('AI 활용력')
  await expect(box).toContainText('질문이 구체적이었어요.')
  await expect(box).not.toContainText(/\d+\s*(점|위)/)
  await expect(page.getByText('제출이 완료되었습니다')).toBeVisible()
})

async function submittedSetup(page: Page, summary: (n: number) => { status: number; json: unknown }) {
  let calls = 0
  await mockApi(page, USER)
  await page.route('**/api/credits', (route) => route.fulfill({ json: { balance: 100 } }))
  await page.route(
    (url) => url.pathname === '/api/attempts/101',
    (route) =>
      route.fulfill({
        json: {
          attempt: { id: '101', startedAt: '2026-11-30T03:00:00Z', submittedAt: '2026-11-30T03:45:00Z' },
          task: { title: '주문 처리 장애 원인 분석' },
        },
      }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts/101/summary',
    (route) => route.fulfill(summary(++calls)),
  )
  await page.goto('/exam/101/submitted')
  return () => calls
}

test('실전 응시자 제출 화면: 회차가 요약을 꺼 두면(403) 요약 칸을 숨긴다', async ({ page }) => {
  await submittedSetup(page, () => ({ status: 403, json: { message: '권한이 없습니다' } }))
  await expect(page.getByText('제출이 완료되었습니다')).toBeVisible()
  await expect(page.getByRole('region', { name: '결과 요약' })).toHaveCount(0)
  await expect(page.getByTestId('summary-pending')).toHaveCount(0)
})

test('실전 응시자 제출 화면: 채점 전(409)에는 안내를 보이고, 채점이 끝나 다시 읽으면 강점이 나온다', async ({ page }) => {
  await submittedSetup(page, (n) =>
    n === 1
      ? { status: 409, json: { message: '아직 채점 중입니다' } }
      : { status: 200, json: { summary: [{ competency: 'usage', strength: '질문이 구체적이었어요.' }] } },
  )
  await expect(page.getByTestId('summary-pending')).toContainText('채점이 끝나면')
  await expect(page.getByRole('region', { name: '결과 요약' })).toContainText('질문이 구체적이었어요.', { timeout: 15000 })
  await expect(page.getByTestId('summary-pending')).toHaveCount(0)
})

test('회차 만들기: 응시자 결과 요약 토글은 기본 꺼짐이고 켜면 true 로 보낸다', async ({ page }) => {
  await mockApi(page, MANAGER)
  const posted: Record<string, unknown>[] = []
  const TASKS = [
    {
      id: 'L1',
      type: 'dev',
      track: 'DEV',
      title: '결제 장애 원인 분석',
      minutes: 60,
      usage: 'LIVE',
      parentId: null,
      status: 'OPEN',
      publishedAt: null,
      updatedAt: null,
    },
  ]
  await page.route(
    (url) => url.pathname === '/api/credits',
    (route) => route.fulfill({ json: { balance: 0 } }),
  )
  await page.route(
    (url) => url.pathname === '/api/console/tasks',
    (route) => route.fulfill({ json: TASKS }),
  )
  await page.route(
    (url) => url.pathname === '/api/console/sessions',
    (route) => {
      if (route.request().method() !== 'POST') return route.fulfill({ json: [] })
      posted.push(route.request().postDataJSON())
      return route.fulfill({ json: { id: 9 } })
    },
  )
  await page.goto('/console/sessions/new')
  await page.getByRole('checkbox', { name: /결제 장애 원인 분석/ }).click()
  await page.getByLabel('회차 이름').fill('요약 토글 시험')
  const toggle = page.getByRole('switch', { name: '응시자에게 결과 요약 보여 주기' })
  await expect(toggle).not.toBeChecked()
  await expect(page.getByText('점수와 순위는 보이지 않습니다.')).toBeVisible()
  await toggle.check()
  await page.getByRole('button', { name: '회차 만들기' }).click()
  await expect.poll(() => posted.length).toBe(1)
  expect(posted[0]).toMatchObject({ candidateSummaryVisible: true })
})

test('회차 수정: 현재 값이 켜져 있고, 끄면 false 만 바꿔 보낸다', async ({ page }) => {
  await mockApi(page, MANAGER)
  const patched: Record<string, unknown>[] = []
  const session = {
    id: 7,
    companyId: 1,
    title: '실전 시험',
    startsAt: '2099-11-25T01:00:00Z',
    endsAt: '2099-11-25T03:00:00Z',
    proctoring: false,
    phase: 'UPCOMING',
    taskIds: [],
    participants: 0,
    entered: 0,
    submitted: 0,
    canceledAt: null,
    unreviewedEvents: 0,
    createdAt: '2026-11-01T00:00:00Z',
    candidateSummaryVisible: true,
  }
  await page.route(
    (url) => url.pathname.startsWith('/api/console/sessions/7'),
    (route) => {
      const req = route.request()
      const path = new URL(req.url()).pathname.replace('/api/console/sessions/7', '')
      const json = (data: unknown) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(data) })
      if (path === '' && req.method() === 'PUT') {
        patched.push(req.postDataJSON())
        return json(session)
      }
      if (path === '') return json({ session, serverNow: '2026-11-25T00:00:00Z', closedAt: null, participants: [] })
      return json([])
    },
  )
  await page.goto('/console/sessions/7')
  await page.getByRole('button', { name: '회차 수정' }).click()
  const toggle = page.getByRole('switch', { name: '응시자에게 결과 요약 보여 주기' })
  await expect(toggle).toBeChecked()
  await toggle.uncheck()
  await page.getByRole('button', { name: '저장' }).click()
  await expect.poll(() => patched.length).toBe(1)
  expect(patched[0]).toMatchObject({ candidateSummaryVisible: false })
})
