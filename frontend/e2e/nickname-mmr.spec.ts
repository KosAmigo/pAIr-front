// 닉네임·랭킹 공개(회원가입, 마이페이지)와 과제 카드의 평균 점수·사람 수.
// @shot 은 .shots/nickname-mmr/ 에 스크린샷을 남긴다(저장소에는 올리지 않는다).
import { expect, test, type Page } from '@playwright/test'
import type { AuthUser } from '../src/auth/auth'
import { mockApi } from './mock'

const TAKEN = 'taken_nick'

/** 닉네임 확인 API: TAKEN 은 이미 사용 중, 나머지는 쓸 수 있음 */
async function mockNicknameCheck(page: Page) {
  const asked: string[] = []
  await page.route(
    (url) => url.pathname === '/api/auth/nicknames/availability',
    (route) => {
      const nick = new URL(route.request().url()).searchParams.get('nickname') ?? ''
      asked.push(nick)
      return route.fulfill({
        json:
          nick.toLowerCase() === TAKEN ? { available: false, message: '이미 사용 중인 닉네임입니다.' } : { available: true, message: null },
      })
    },
  )
  return asked
}

test('회원가입: 닉네임 형식·중복을 바로 알려 주고, 가입 요청에 닉네임을 실어 보낸다', async ({ page }) => {
  const asked = await mockNicknameCheck(page)
  let signupBody: Record<string, unknown> | null = null
  await page.route(
    (url) => url.pathname === '/api/auth/email-verifications',
    (route) => route.fulfill({ json: { message: '인증 코드를 보냈습니다.' } }),
  )
  await page.route(
    (url) => url.pathname === '/api/auth/signup',
    (route) => {
      signupBody = route.request().postDataJSON()
      return route.fulfill({ status: 400, json: { message: '테스트: 가입은 여기서 멈춘다' } })
    },
  )
  await page.goto('/signup')

  const nickname = page.getByLabel('닉네임')
  await nickname.fill('a')
  await expect(page.locator('#nickname-status')).toContainText('2~12자')
  await nickname.fill(TAKEN)
  await expect(page.locator('#nickname-status')).toContainText('이미 사용 중인 닉네임입니다.')
  await nickname.fill('새닉네임_1')
  await expect(page.locator('#nickname-status')).toContainText('쓸 수 있는 닉네임입니다.')
  // 형식이 틀린 값은 서버에 묻지 않는다
  expect(asked).not.toContain('a')

  await page.getByLabel('이름').fill('김가입')
  await page.getByLabel('이메일').fill('new@example.test')
  await page.getByRole('button', { name: '인증 코드 발송' }).click()
  await page.getByLabel('인증 코드').fill('123456')
  await page.getByLabel('비밀번호', { exact: true }).fill('password123')
  await page.getByLabel('비밀번호 확인').fill('password123')
  // 약관·방침이 링크로 나뉘어 있어 글자 한 덩어리로는 못 찾는다. 동의 체크박스를 이름으로 찾는다
  await page.getByLabel('서비스 이용약관과 개인정보 처리방침에 동의합니다').check({ force: true })
  await page.getByRole('button', { name: '가입하기' }).click()
  await expect.poll(() => signupBody).toMatchObject({ nickname: '새닉네임_1', name: '김가입' })
})

const USER: AuthUser = {
  id: 7,
  email: 'user@example.test',
  name: '응시자',
  role: 'USER',
  companyId: null,
  companyName: null,
  emailVerified: true,
  passwordChangeRequired: false,
  nickname: null,
  rankingPublic: false,
}

async function mypageSetup(page: Page) {
  let me: AuthUser = { ...USER }
  await mockApi(page, me)
  await mockNicknameCheck(page)
  await page.route('**/api/credits', (route) => route.fulfill({ json: { balance: 0 } }))
  await page.route(
    (url) => url.pathname === '/api/auth/me',
    (route) => route.fulfill({ json: me }),
  )
  await page.route(
    (url) => url.pathname === '/api/auth/me/nickname',
    (route) => {
      me = { ...me, nickname: route.request().postDataJSON().nickname }
      return route.fulfill({ json: me })
    },
  )
  await page.route(
    (url) => url.pathname === '/api/auth/me/ranking',
    (route) => {
      me = { ...me, rankingPublic: route.request().postDataJSON().rankingPublic }
      return route.fulfill({ json: me })
    },
  )
}

test('마이페이지: 닉네임을 정해야 랭킹 공개를 켤 수 있다', async ({ page }) => {
  await mypageSetup(page)
  await page.goto('/mypage')
  const panel = page.locator('section').filter({ has: page.getByRole('heading', { name: '닉네임과 랭킹' }) })
  const toggle = panel.getByRole('switch', { name: '랭킹 공개' })
  await expect(panel.getByText('아직 정하지 않았습니다')).toBeVisible()
  await expect(toggle).toBeDisabled()

  await panel.getByRole('button', { name: '닉네임 정하기' }).click()
  await panel.getByLabel('닉네임').fill(TAKEN)
  await expect(panel.getByRole('button', { name: '저장' })).toBeDisabled()
  await panel.getByLabel('닉네임').fill('코딩왕')
  await expect(panel.getByText('쓸 수 있는 닉네임입니다.')).toBeVisible()
  await panel.getByRole('button', { name: '저장' }).click()
  await expect(panel.getByText('코딩왕', { exact: true })).toBeVisible()

  await expect(toggle).toBeEnabled()
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await expect(panel.getByRole('status')).toHaveText('랭킹 공개를 켰습니다.')
})

test('마이페이지: 기업 계정에는 닉네임·랭킹 칸이 없다', async ({ page }) => {
  await mockApi(page, { ...USER, role: 'MANAGER', companyId: 1, companyName: '회사' })
  await page.route('**/api/credits', (route) => route.fulfill({ json: { balance: 0 } }))
  await page.goto('/mypage')
  await expect(page.getByRole('heading', { name: '기본 정보' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '닉네임과 랭킹' })).toHaveCount(0)
})

const taskDef = (id: string, title: string) => ({
  id,
  type: 'dev',
  title,
  minutes: 40,
  description: ['설명'],
  requirements: [],
  notes: [],
  followUps: [],
  openFile: 'A.java',
  editableFile: null,
})

async function tasksSetup(page: Page) {
  await mockApi(page, USER)
  await page.route('**/api/credits', (route) => route.fulfill({ json: { balance: 100 } }))
  await page.route(
    (url) => url.pathname === '/api/attempts',
    (route) => route.fulfill({ json: [] }),
  )
  await page.route(
    (url) => url.pathname === '/api/tasks',
    (route) =>
      route.fulfill({
        json: [
          {
            id: 'order-deadlock',
            type: 'dev',
            title: '주문 처리 장애 원인 분석',
            minutes: 40,
            status: 'OPEN',
            people: 1240,
            averageScore: 64.3,
          },
          { id: 'coupon-race', type: 'dev', title: '쿠폰 중복 발급 버그 수정', minutes: 40, status: 'OPEN', people: 0, averageScore: null },
        ],
      }),
  )
  await page.route(
    (url) => /^\/api\/tasks\/[^/]+$/.test(url.pathname),
    (route) => {
      const id = new URL(route.request().url()).pathname.split('/').pop()!
      return route.fulfill({ json: taskDef(id, id === 'order-deadlock' ? '주문 처리 장애 원인 분석' : '쿠폰 중복 발급 버그 수정') })
    },
  )
}

test('과제 카드: 평균 점수와 사람 수를 보여 주고, 응시자가 없으면 그렇게 알린다', async ({ page }) => {
  await tasksSetup(page)
  await page.goto('/tasks')
  await expect(page.getByLabel('평균 64.3점, 1240명 응시').first()).toBeVisible()
  await expect(page.getByText('1,240').first()).toBeVisible()
  await expect(page.getByText('아직 응시자 없음').first()).toBeVisible()
})

test('@shot 닉네임·랭킹·과제 카드 스크린샷', async ({ page }, info) => {
  // 가입 화면은 로그인하기 전에 찍는다(로그인하면 가입 화면에서 나간다)
  await mockNicknameCheck(page)
  await page.goto('/signup')
  await page.getByLabel('닉네임').fill('새닉네임_1')
  await expect(page.getByText('쓸 수 있는 닉네임입니다.')).toBeVisible()
  await page.screenshot({ path: `.shots/nickname-mmr/signup-${info.project.name}.png`, fullPage: true })

  await mypageSetup(page)
  await page.goto('/mypage')
  await page.getByRole('button', { name: '닉네임 정하기' }).click()
  await page.getByLabel('닉네임').fill('코딩왕')
  await expect(page.getByText('쓸 수 있는 닉네임입니다.')).toBeVisible()
  await page.screenshot({ path: `.shots/nickname-mmr/mypage-${info.project.name}.png`, fullPage: true })

  await tasksSetup(page)
  await page.goto('/tasks')
  await expect(page.getByText('아직 응시자 없음').first()).toBeVisible()
  await page.screenshot({ path: `.shots/nickname-mmr/tasks-${info.project.name}.png`, fullPage: true })
})
