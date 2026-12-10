// 발표용 리포트 화면 캡처. 실제 채점 결과 JSON 모양 그대로의 가짜 응답을 넣는다(샘플 이름만 사용).
// @shot 은 .shots/report-capture/ 에 화면 전체를 남기고, 발표 캡처는 CAPTURE_DIR 이 있을 때만 그 폴더에 저장한다.
import { expect, test, type Page } from '@playwright/test'
import type { AuthUser } from '../src/auth/auth'
import type { Coaching, Evaluation, Report } from '../src/api'
import { mockApi } from './mock'

test.use({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 })

const USER: AuthUser = {
  id: 7,
  email: 'user@example.test',
  name: '김지우',
  role: 'USER',
  companyId: null,
  companyName: null,
  emailVerified: true,
  passwordChangeRequired: false,
  nickname: '지우',
  rankingPublic: true,
}
const MANAGER: AuthUser = {
  id: 2,
  email: 'manager@example.test',
  name: '박서연',
  role: 'MANAGER',
  companyId: 1,
  companyName: '샘플 주식회사',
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

const REPORT: Report = {
  version: 2,
  scheme: 'additive',
  total: 74,
  max: 100,
  attemptId: '101',
  taskId: 'order-deadlock',
  taskTitle: '주문 취소 시 재고가 두 번 복구되는 문제 해결',
  taskType: 'dev',
  assistant: 'gpt-5-mini',
  judgeModel: 'claude-sonnet-5-5',
  startedAt: '2026-12-08T03:00:00Z',
  submittedAt: '2026-12-08T03:42:00Z',
  durationSec: 2520,
  chatTurns: 6,
  firstValidMinutes: 9,
  items: [
    {
      key: 'usage',
      name: 'AI 활용력',
      max: 20,
      score: 16,
      checks: [
        chk('A1', '목표를 적어서 질문함', 'AWARDED', 4, 0, {
          evidence: ['#T01'],
          reason: '첫 질문에 "주문 취소 때 재고가 두 번 늘어나는 원인"이라는 목표가 분명히 있어요.',
        }),
        chk('A2', '관련 자료를 같이 붙임', 'AWARDED', 4, 0, {
          evidence: ['#T01', 'OrderService.java'],
          reason: '취소 처리 코드를 질문에 붙였어요.',
        }),
        chk('A3', '여러 방법을 비교함', 'PARTIAL', 4, 2, {
          evidence: ['#T03'],
          reason: '락과 멱등 키를 언급했지만 장단점 비교까지는 가지 않았어요.',
        }),
        chk('A4', 'AI 답을 다시 확인 요청함', 'AWARDED', 4, 0, {
          evidence: ['#T05'],
          reason: '답이 맞는지 테스트로 확인해 달라고 다시 물었어요.',
        }),
        chk('A5', '기대한 형식으로 요청함', 'AWARDED', 4, 0, { evidence: ['#T03'], reason: '고친 코드만 달라고 형식을 정했어요.' }),
      ],
    },
    {
      key: 'control',
      name: 'AI 통제력',
      max: 15,
      score: 11,
      checks: [
        chk('C1', 'AI 답을 실행해서 확인함', 'AWARDED', 5, 0, {
          evidence: ['#T04'],
          reason: '고친 코드를 돌려 보고 결과를 붙여 말했어요.',
        }),
        chk('C2', '틀린 부분을 짚어 바로잡음', 'SPLIT', 5, 2, {
          evidence: ['#T05'],
          reason: '판정 엇갈림: 2명 중 1명만 보인다고 봐서 2점을 줬어요.',
        }),
        chk('C3', '검토 없이 붙여 넣지 않음', 'AWARDED', 5, 0, { evidence: ['#T06'] }),
      ],
    },
    {
      key: 'decomposition',
      name: '문제 분해력',
      max: 10,
      score: 8,
      checks: [
        chk('D1', '문제를 작은 단계로 나눔', 'AWARDED', 8, 0, {
          evidence: ['#T02'],
          reason: '원인 찾기, 고치기, 테스트하기 순서로 나눴어요.',
        }),
      ],
    },
    {
      key: 'delegation',
      name: '위임 판단력',
      max: 10,
      score: 7,
      checks: [
        chk('E1', '맡길 일과 직접 할 일을 구분함', 'PARTIAL', 10, 3, {
          evidence: ['#T04'],
          reason: '코드 수정은 맡기고 테스트 판단은 직접 했어요.',
        }),
      ],
    },
    {
      key: 'delivery',
      name: 'AI 결과 도출력',
      max: 30,
      score: 24,
      checks: [chk('R', '숨은 사례 통과율', 'PARTIAL', 30, 6, { method: 'AUTO', reason: '숨은 사례 5개 중 4개 통과' })],
    },
    {
      key: 'potential',
      name: '성과 잠재력',
      max: 15,
      score: 8,
      checks: [
        chk('P1', '같은 방식으로 다시 풀 수 있음', 'PARTIAL', 15, 7, {
          evidence: ['#T06'],
          reason: '핵심 단계를 정리해 두어 다시 풀 수 있어요.',
        }),
      ],
    },
  ] as Report['items'],
  summary: {
    strength: '질문마다 목표와 자료를 같이 적어서 AI의 답이 정확했어요.',
    weakness: '해결 방법을 두 가지 이상 견주어 보지 않았어요.',
    next: '락과 멱등 키의 장단점을 표로 비교해서 물어보세요.',
  },
  notes: [],
  hiddenTests: [
    { name: 'required_1', passed: true },
    { name: 'required_2', passed: true },
    { name: 'required_3', passed: true },
    { name: 'optional_1', passed: true },
    { name: 'optional_2', passed: false },
  ],
  hiddenTestsNote: '같은 취소 요청이 두 번 와도 재고가 한 번만 복구되는지 확인합니다.',
  r2KeyTurns: [],
  tokens: {},
  transcript: [
    {
      turn: 1,
      role: 'user',
      time: '03:02',
      text: '주문 취소 때 재고가 두 번 늘어나는 원인을 찾고 싶어. OrderService.java의 cancel 메서드를 붙일게.',
    },
    {
      turn: 2,
      role: 'ai',
      time: '03:03',
      text: '취소 이벤트가 두 번 들어오면 같은 재고 복구 코드가 두 번 실행됩니다. 취소 상태를 먼저 확인하지 않는 것이 원인으로 보여요.',
    },
    { turn: 3, role: 'user', time: '03:07', text: '락을 거는 방법이랑 멱등 키를 쓰는 방법이 있을 것 같은데, 고친 코드만 보여 줘.' },
    { turn: 4, role: 'ai', time: '03:08', text: '이미 취소된 주문이면 바로 반환하도록 상태 확인을 추가했습니다.' },
    { turn: 5, role: 'user', time: '03:14', text: '돌려 보니 두 번째 호출에서도 재고가 늘었어. 이 답이 맞는지 테스트로 다시 확인해 줘.' },
    { turn: 6, role: 'user', time: '03:30', text: '상태 확인과 재고 복구를 한 트랜잭션으로 묶었더니 통과했어. 핵심 단계를 정리해 둘게.' },
  ] as unknown as Report['transcript'],
}

const COACHING: Coaching = {
  grow: [
    {
      competency: 'potential',
      reason: '해결 과정을 다시 쓸 수 있게 정리하는 습관이 더 필요해요.',
      practice: ['풀이 순서를 번호로 적어 둔다', '다른 방법과 비교한 이유를 한 줄 남긴다', '같은 유형을 한 번 더 풀어 본다'],
      tasks: [
        { code: 'A12', title: '쿠폰 중복 사용 막기', track: 'DEV', minutes: 40, origin: null },
        { code: 'B7', title: '환불 정책 개편안 비교', track: 'BIZ', minutes: 30, origin: null },
      ],
    },
  ],
  items: [
    {
      competency: 'usage',
      did: '질문마다 목표와 자료를 같이 적었어요.',
      why: '목표와 자료가 있으면 AI가 엉뚱한 답을 줄일 수 있어요.',
      next: '해결 방법 두 가지를 표로 견주어 달라고 해 보세요.',
    },
    {
      competency: 'control',
      did: '고친 코드를 직접 돌려 보고 틀린 부분을 짚었어요.',
      why: 'AI 답을 그대로 믿지 않아야 숨은 오류를 잡을 수 있어요.',
      next: '실패한 사례를 AI에게 그대로 보여 주고 원인을 묻어 보세요.',
    },
  ],
  rating: { before: 1000, after: 1038, tier: 'GOLD', tierBefore: 'SILVER' },
  history: [
    { attemptId: '90', taskTitle: '쿠폰 할인 계산', finishedAt: '2026-11-20T00:00:00Z', scores: { usage: 12, control: 7, delivery: 18 } },
    {
      attemptId: '95',
      taskTitle: '배송비 계산 오류 수정',
      finishedAt: '2026-11-25T00:00:00Z',
      scores: { usage: 14, control: 9, delivery: 21 },
    },
  ],
}

const EVALUATION: Evaluation = {
  total: 74,
  percentile: 88,
  rank: 5,
  of: 40,
  focus: { key: 'ACCURACY', label: '정확성 중심', competencies: ['control', 'delivery'] },
  focusScores: { control: 11, delivery: 24 },
  strengths: ['원인을 먼저 설명한 뒤 고쳐 달라고 요청했다', '고친 코드를 직접 돌려 보고 틀린 부분을 바로잡았다'],
  risks: ['해결 방법을 서로 견주어 보지 않고 한 가지로 정했다'],
  items: [
    {
      competency: 'usage',
      score: 16,
      max: 20,
      agreement: 'AGREE',
      evidence: [{ turn: 1, quote: '주문 취소 때 재고가 두 번 늘어나는 원인을 찾고 싶어' }],
    },
    {
      competency: 'control',
      score: 11,
      max: 15,
      agreement: 'SPLIT',
      evidence: [{ turn: 5, quote: '돌려 보니 두 번째 호출에서도 재고가 늘었어' }],
    },
    {
      competency: 'decomposition',
      score: 8,
      max: 10,
      agreement: 'AGREE',
      evidence: [{ turn: 6, quote: '상태 확인과 재고 복구를 한 트랜잭션으로 묶었더니 통과했어' }],
    },
    {
      competency: 'delegation',
      score: 7,
      max: 10,
      agreement: 'AGREE',
      evidence: [{ turn: 3, quote: '락을 거는 방법이랑 멱등 키를 쓰는 방법이 있을 것 같은데, 고친 코드만 보여 줘' }],
    },
    {
      competency: 'delivery',
      score: 24,
      max: 30,
      agreement: 'AGREE',
      evidence: [{ turn: 6, quote: '상태 확인과 재고 복구를 한 트랜잭션으로 묶었더니 통과했어' }],
    },
    {
      competency: 'potential',
      score: 8,
      max: 15,
      agreement: 'AGREE',
      evidence: [{ turn: 6, quote: '핵심 단계를 정리해 둘게' }],
    },
  ],
  hiddenFlawCaught: true,
  proctor: { total: 2, byType: { TAB_HIDDEN: 2 } },
  timeUsedSec: 2520,
  timeLimitSec: 3600,
  autoSubmitted: false,
}

const OUT = process.env.CAPTURE_DIR

async function selfSetup(page: Page) {
  await mockApi(page, USER)
  await page.route('**/api/credits', (route) => route.fulfill({ json: { balance: 100 } }))
  await page.route(
    (url) => url.pathname === '/api/attempts/101/report',
    (route) => route.fulfill({ json: { status: 'DONE', error: null, report: REPORT, coaching: COACHING } }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts/101/rating',
    (route) => route.fulfill({ json: { status: 'NOT_RATED' } }),
  )
  await page.goto('/report/101')
  await expect(page.getByText(REPORT.taskTitle).first()).toBeVisible()
}

async function consoleSetup(page: Page) {
  await mockApi(page, MANAGER)
  const session = {
    id: 7,
    companyId: 1,
    title: '12월 신입 백엔드 채용',
    startsAt: '2026-12-08T03:00:00Z',
    endsAt: '2026-12-08T05:00:00Z',
    proctoring: true,
    phase: 'ENDED',
    taskIds: ['T1'],
    participants: 1,
    entered: 1,
    submitted: 1,
    canceledAt: null,
    unreviewedEvents: 0,
    createdAt: '2026-12-01T00:00:00Z',
  }
  const participant = {
    id: 21,
    name: '김지우',
    email: 'sample@example.test',
    inviteStatus: 'SENT',
    inviteError: null,
    invitedAt: '2026-12-02T00:00:00Z',
    remindedAt: null,
    enteredAt: '2026-12-08T03:00:30Z',
    startedAt: '2026-12-08T03:01:00Z',
    submittedAt: '2026-12-08T03:42:00Z',
    attempts: { T1: '101' },
    linkExpired: false,
  }
  await page.route(
    (url) => url.pathname.startsWith('/api/console/sessions/7'),
    (route) => {
      const path = new URL(route.request().url()).pathname.replace('/api/console/sessions/7', '')
      const json = (data: unknown) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(data) })
      if (path === '') return json({ session, serverNow: '2026-12-08T06:00:00Z', closedAt: null, participants: [participant] })
      if (path === '/retention')
        return json({
          expiresAt: '2027-01-08T00:00:00Z',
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
    (route) => route.fulfill({ json: { status: 'DONE', error: null, report: REPORT, evaluation: EVALUATION } }),
  )
  await page.goto('/console/sessions/7/attempts/21')
  await expect(page.getByText('LIVE EVALUATION REPORT')).toBeVisible()
}

async function shot(page: Page, name: string) {
  await page.waitForTimeout(900)
  await page.screenshot({ path: `.shots/report-capture/${name}.png` })
}

test('@shot 자가진단 리포트 구역별', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-1440', '한 번만 찍는다')
  await selfSetup(page)
  await shot(page, 'self-1-top')
  const feedback = page.getByRole('region', { name: '역량별 피드백' })
  await feedback.scrollIntoViewIfNeeded()
  await feedback.getByRole('button', { name: '자세히 보기' }).first().click()
  await page.addStyleTag({ content: '* { scroll-margin-top: 96px }' })
  await feedback.getByRole('heading', { name: 'AI 활용력' }).evaluate((el) => el.scrollIntoView({ block: 'start' }))
  await shot(page, 'self-2-feedback')
  if (OUT) await page.screenshot({ path: `${OUT}/리포트_자가진단_코칭.png` })
})

test('@shot 실전 평가 리포트 구역별', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-1440', '한 번만 찍는다')
  await consoleSetup(page)
  await shot(page, 'live-1-top')
  await page.getByRole('table', { name: /역량별 점수/ }).scrollIntoViewIfNeeded()
  await shot(page, 'live-2-table')
  await page.getByTestId('eval-hidden').scrollIntoViewIfNeeded()
  await shot(page, 'live-3-facts')
  // 발표용: 평가 요약과 역량별 근거 인용이 한 화면에 보이게 맞춘다
  await page.addStyleTag({ content: '* { scroll-margin-top: 96px }' })
  await page.getByRole('heading', { name: '평가 요약' }).evaluate((el) => el.scrollIntoView({ block: 'start' }))
  await shot(page, 'live-4-deck')
  if (OUT) await page.screenshot({ path: `${OUT}/리포트_실전_평가.png` })
})

const at = (n: number) => new Date(2026, 11, 8, 9, n).toISOString()
const job = (o: Record<string, unknown>) => ({
  batchId: 'b1',
  status: 'QUEUED',
  step: null,
  taskCode: null,
  passed: null,
  checks: [],
  error: null,
  mode: 'NOW',
  deadlineAt: null,
  queuePosition: null,
  track: 'DEV',
  minutes: 40,
  ...o,
})

test('@shot 관리자 과제 생성 진행 화면', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-1440', '한 번만 찍는다')
  const api = await mockApi(page)
  api.seedJobs([
    job({ jobId: 'a1', status: 'RUNNING', step: '설계도 작성 중', topic: '쿠폰 중복 할인 오류 수정', createdAt: at(1) }),
    job({ jobId: 'a2', status: 'QUEUED', queuePosition: 1, topic: '주문 취소 시 재고 복구', createdAt: at(2), minutes: 30 }),
    job({
      jobId: 'a3',
      status: 'DONE',
      step: '완료',
      taskCode: 'N7',
      passed: true,
      topic: '배송비 계산 오류 수정',
      createdAt: at(3),
      checks: [
        { name: '컴파일', ok: true, detail: '' },
        { name: '정답 통과', ok: true, detail: '' },
        { name: '오답 거르기', ok: true, detail: '' },
      ],
    }),
  ])
  await page.goto('/console/tasks/generating?job=a1')
  await expect(page.getByRole('region', { name: '작업 상세' }).getByRole('heading', { name: '쿠폰 중복 할인 오류 수정' })).toBeVisible()
  await shot(page, 'taskgen-running')
  if (OUT) await page.screenshot({ path: `${OUT}/과제생성_진행.png` })
})
