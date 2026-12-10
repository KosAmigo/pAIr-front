// 가산식 리포트: 받은 점수 중심 표시, 근거 칩, 자가진단에서 모델명 등 숨김. 감점식(옛 응시)도 그대로 나오는지 함께 본다.
import { expect, test, type Page } from '@playwright/test'
import type { AuthUser } from '../src/auth/auth'
import type { Report } from '../src/api'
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

const chk = (code: string, label: string, status: string, points: number, deducted: number, extra: object = {}) => ({
  code,
  label,
  method: 'JUDGE',
  points,
  deducted,
  status,
  evidence: [],
  reason: null,
  ...extra,
})

const ADDITIVE: Report = {
  version: 2,
  scheme: 'additive',
  total: 66,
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
  items: [
    {
      key: 'usage',
      name: 'AI 활용력',
      max: 20,
      score: 9,
      checks: [
        chk('A1', '목표를 적어서 질문함', 'AWARDED', 4, 0, {
          evidence: ['#T01', 'NOTES.md', '후속 Q2', 'tool_call: grep'],
          reason: '첫 질문에 목표가 있어요.',
        }),
        chk('A2', '자료를 같이 붙임', 'SPLIT', 4, 2, {
          reason: '판정 엇갈림: 1/2 판정만 보인다고 봐서 2점을 줌.',
          judges: [
            { judge: 'claude', model: 'claude-sonnet-5-5', violated: true, count: 1, evidence: ['#T02'], reason: '보임' },
            { judge: 'openai', model: 'gpt-5-judge', violated: false, count: 0, evidence: [], reason: '안 보임' },
          ],
        }),
        chk('A3', '여러 방법을 비교함', 'NOT_SHOWN', 4, 4),
        chk('A4', '다시 확인 요청', 'NO_EVIDENCE', 3, 3),
        chk('A5', '후속 답에서 설명', 'SKIPPED', 3, 3),
        chk('S1', '큰 감점: AI 답을 그대로 붙임', 'DEDUCTED', 3, 3, { evidence: ['#T03'], reason: '검토 없이 붙여 넣음' }),
        chk('Gu', '결과가 낮아 AI 활용 점수를 줄임 (g(R))', 'DEDUCTED', 0, 1, { method: 'AUTO' }),
      ],
    },
    { key: 'control', name: 'AI 통제력', max: 15, score: 11, checks: [chk('C1', '답을 실행해 봄', 'AWARDED', 11, 0)] },
    { key: 'delivery', name: 'AI 결과 도출력', max: 30, score: 18, checks: [chk('R', '결과 점수', 'PARTIAL', 30, 12, { method: 'AUTO' })] },
  ] as Report['items'],
  summary: null,
  notes: [],
  hiddenTests: [
    { name: 'required_1', passed: true },
    { name: 'required_2', passed: false },
    { name: 'required_3', passed: true },
  ],
  hiddenTestsNote: '재고 복구가 한 번만 일어나는지 확인합니다.',
  r2KeyTurns: [{ turn: 2, adoption: 0.8, verdicts: [{ replay: 1, same: true, reason: '같은 해결책' }] }],
  tokens: { assistant: { input: 100, output: 50 }, judge_claude: { input: 900, output: 90, model: 'claude-sonnet-5-5' } },
  transcript: [
    { turn: 1, role: 'user', time: '03:01', text: '주문 취소 로직을 설명해 줘' },
    { turn: 2, role: 'ai', time: '03:02', text: '취소 이벤트가 두 번 오면 재고가 두 번 복구됩니다' },
    { turn: 3, role: 'user', time: '03:03', text: '그대로 붙여 넣을게' },
  ] as unknown as Report['transcript'],
}

const DEDUCT: Report = {
  ...ADDITIVE,
  scheme: 'deduct',
  items: [
    {
      key: 'usage',
      name: 'AI 활용력',
      max: 20,
      score: 17,
      checks: [chk('U1', '목표 없이 질문함', 'DEDUCTED', 3, 3, { evidence: ['#T01'], reason: '목표가 없어요.' })],
    },
  ] as Report['items'],
}

async function selfSetup(page: Page, report: Report) {
  await mockApi(page, USER)
  await page.route('**/api/credits', (route) => route.fulfill({ json: { balance: 100 } }))
  await page.route(
    (url) => url.pathname === '/api/attempts/101/report',
    (route) => route.fulfill({ json: { status: 'DONE', error: null, report } }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts/101/rating',
    (route) => route.fulfill({ json: { status: 'NOT_RATED' } }),
  )
  await page.goto('/report/101')
  await expect(page.getByText('주문 처리 장애 원인 분석').first()).toBeVisible()
}

test('자가진단 가산식: 받은 점수, 체크 상태 한글 이름, 결과 R 한 줄 설명, 큰 감점이 나온다', async ({ page }) => {
  await selfSetup(page, ADDITIVE)
  await expect(page.getByText('가산식, 3개 항목')).toBeVisible()
  await expect(page.getByTestId('result-score')).toHaveText('18/30')
  await expect(page.getByTestId('result-g')).toHaveText('g 0.80')
  await expect(page.getByText('결과가 60%라서 과정 점수의 80%만 인정했어요')).toBeVisible()
  await expect(page.getByRole('heading', { name: '항목별 점수와 보여 준 것' })).toBeVisible()

  await page.getByRole('button', { name: /AI 활용력/ }).click()
  const detail = page.locator('#competency-detail')
  const statuses = detail.getByTestId('check-status')
  await expect(statuses).toHaveText(['보임', '판정 엇갈림, 부분 점수', '안 보임', '근거 없음', '해당 없음'])
  await expect(detail.getByRole('row', { name: /A2/ })).toContainText('2/4')
  await expect(detail).toContainText('결과가 낮아서 이 항목의 과정 점수가 1점 줄었어요')
  await expect(detail).toContainText('큰 감점')
  await expect(detail).toContainText('해당됨, -3점')
  // 자가진단은 채점 모델별 판정을 보이지 않는다
  await expect(detail).not.toContainText('gpt-5-judge')
})

test('자가진단 가산식: 근거 칩이 종류별로 나뉘고 #T와 후속 Q는 눌러서 이동한다', async ({ page }) => {
  await selfSetup(page, ADDITIVE)
  await page.getByRole('button', { name: /AI 활용력/ }).click()
  const detail = page.locator('#competency-detail')
  await detail.getByRole('button', { name: '대화 1번째 턴으로 이동' }).first().click()
  await expect(page.locator('#turn-1')).toHaveClass(/ring-brand/)
  await expect(detail.getByRole('button', { name: '후속 질문 2번 답으로 이동' })).toBeVisible()
  // 파일명은 칩, 그 밖의 글자는 칩이 아닌 일반 글자
  await expect(detail.getByText('NOTES.md')).toBeVisible()
  const plain = detail.getByText('tool_call: grep')
  await expect(plain).toBeVisible()
  expect(await plain.evaluate((el) => el.className)).not.toMatch(/font-mono|bg-/)
})

test('자가진단 가산식: 모델명, 토큰 표, R1 REPLAY 는 숨기고 숨은 사례는 요약과 설명만 보인다', async ({ page }) => {
  await selfSetup(page, ADDITIVE)
  await expect(page.getByText('claude-sonnet-5-5')).toHaveCount(0)
  await expect(page.getByText('gpt-5-mini')).toHaveCount(0)
  await expect(page.getByText('TOKENS')).toHaveCount(0)
  await expect(page.getByText('R1 REPLAY')).toHaveCount(0)
  await expect(page.getByTestId('hidden-summary')).toHaveText('숨은 테스트 케이스 3개 중 2개 통과')
  await expect(page.getByText('재고 복구가 한 번만 일어나는지 확인합니다.')).toBeVisible()
  await expect(page.getByText('required_2')).toHaveCount(0)
})

test('자가진단 가산식: 숨은 사례 설명이 없으면 요약만 나온다', async ({ page }) => {
  await selfSetup(page, { ...ADDITIVE, hiddenTestsNote: null })
  await expect(page.getByTestId('hidden-summary')).toHaveText('숨은 테스트 케이스 3개 중 2개 통과')
  await expect(page.getByText('재고 복구가')).toHaveCount(0)
})

test('자가진단 감점식(옛 응시): 감점 내역 표가 그대로 나오고 모델명은 숨는다', async ({ page }) => {
  await selfSetup(page, DEDUCT)
  await expect(page.getByText('감점식, 1개 항목')).toBeVisible()
  await expect(page.getByTestId('result-score')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '항목별 점수와 감점 내역' })).toBeVisible()
  await page.getByRole('button', { name: /AI 활용력/ }).click()
  await expect(page.locator('#competency-detail')).toContainText('목표 없이 질문함')
  await expect(page.locator('#competency-detail')).toContainText('-3')
  await expect(page.getByText('claude-sonnet-5-5')).toHaveCount(0)
})

test('콘솔 응시 상세(관리자 화면): 모델명, 토큰 표, R1 REPLAY, 숨은 테스트 이름이 그대로 보인다', async ({ page }) => {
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
    (route) => route.fulfill({ json: { status: 'DONE', error: null, report: ADDITIVE } }),
  )
  await page.goto('/console/sessions/7/attempts/21')
  await expect(page.getByText('주문 처리 장애 원인 분석').first()).toBeVisible()
  await expect(page.getByText('claude-sonnet-5-5').first()).toBeVisible()
  await expect(page.getByText('R1 REPLAY')).toBeVisible()
  await expect(page.getByText('TOKENS')).toBeVisible()
  await expect(page.getByText('required_2')).toBeVisible()
  await expect(page.getByTestId('result-score')).toHaveText('18/30')
})
