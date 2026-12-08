// UI 입력 개선: 기업 도입 문의의 회원 명단 끌어놓기 칸, 회차 대상자 표 입력.
// @shot 은 .shots/ui-input-fixes/ 에 스크린샷을 남긴다(저장소에는 올리지 않는다).
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './mock'
import type { AuthUser } from '../src/auth/auth'

const manager: AuthUser = {
  id: 2,
  email: 'manager@example.test',
  name: '매니저',
  role: 'MANAGER',
  companyId: 1,
  companyName: '회사',
  emailVerified: true,
  passwordChangeRequired: false,
}
const session = {
  id: 7,
  companyId: 1,
  title: '예정된 시험',
  startsAt: '2030-01-01T01:00:00Z',
  endsAt: '2030-01-01T03:00:00Z',
  proctoring: true,
  phase: 'UPCOMING',
  taskIds: [],
  participants: 1,
  entered: 0,
  submitted: 0,
  canceledAt: null,
  unreviewedEvents: 0,
  createdAt: '2026-01-01T00:00:00Z',
}
const invited = {
  id: 1,
  name: '기존',
  email: 'old@example.test',
  inviteStatus: 'SENT',
  invitedAt: '2026-11-01T00:00:00Z',
  remindedAt: null,
  enteredAt: null,
}

/** 끌어놓기를 흉내 낸다: 페이지 안에서 File 을 담은 DataTransfer 로 drag 이벤트를 보낸다 */
async function dropFile(page: Page, selector: string, name: string, content: string) {
  const dt = await page.evaluateHandle(
    ([n, c]) => {
      const d = new DataTransfer()
      d.items.add(new File([c], n, { type: 'text/csv' }))
      return d
    },
    [name, content] as const,
  )
  await page.dispatchEvent(selector, 'dragenter', { dataTransfer: dt })
  await page.dispatchEvent(selector, 'dragover', { dataTransfer: dt })
  await page.dispatchEvent(selector, 'drop', { dataTransfer: dt })
}

test('기업 도입 문의: 회원 명단을 끌어다 놓으면 파일 이름이 보이고 문의에 실려 간다', async ({ page }) => {
  let sentFile: string | null = null
  await page.route(
    (url) => url.pathname === '/api/company-inquiries',
    async (route) => {
      sentFile = (route.request().postData() ?? '').match(/filename="([^"]+)"/)?.[1] ?? null
      await route.fulfill({ status: 201, json: { id: 1 } })
    },
  )
  await page.goto('/signup?type=company')
  await expect(page.getByText('파일을 끌어다 놓거나 눌러서 고르세요')).toBeVisible()

  await page.getByLabel('회사명').fill('아미고테크')
  await page.getByLabel('사업자 번호').fill('123-45-67890')
  await page.getByLabel('담당자 이름').fill('김담당')
  await page.getByLabel('담당자 이메일').fill('owner@example.test')
  await dropFile(page, '#members', '명단.csv', '회원명,회원이메일,역할\n김담당,owner@example.test,MANAGER\n')
  await expect(page.getByText('명단.csv')).toBeVisible()

  // 개인정보 처리방침 동의가 필수라 체크해야 제출 버튼이 켜진다
  await page.getByLabel(/개인정보 처리방침에 동의합니다/).check({ force: true })
  await page.getByRole('button', { name: '문의 제출' }).click()
  await expect(page.getByRole('status')).toContainText('문의가 접수되었습니다')
  expect(sentFile).toBe('명단.csv')
})

async function sessionSetup(page: Page) {
  await mockApi(page, manager)
  await page.route(
    (url) => url.pathname === '/api/credits',
    (route) => route.fulfill({ json: { balance: 0 } }),
  )
  await page.route(
    (url) => url.pathname === '/api/console/sessions/7',
    (route) => route.fulfill({ json: { session, serverNow: new Date().toISOString(), closedAt: null, participants: [invited] } }),
  )
  const added: unknown[] = []
  await page.route(
    (url) => url.pathname === '/api/console/sessions/7/participants',
    async (route) => {
      if (route.request().method() !== 'POST') return route.fallback()
      added.push(route.request().postDataJSON())
      await route.fulfill({ json: { added: 2, rejected: [] } })
    },
  )
  return { added }
}

test('대상자 추가: 표에 한 줄씩 적고, 엑셀 여러 줄 붙여 넣기는 행으로 펼친다', async ({ page }) => {
  const { added } = await sessionSetup(page)
  await page.goto('/console/sessions/7?tab=participants')
  const table = page.getByRole('table', { name: '추가할 대상자' })
  await expect(table).toBeVisible()

  await page.getByLabel('1번째 이름').fill('홍길동')
  await page.getByLabel('1번째 이메일').fill('gildong@example.test')
  await page.getByLabel('1번째 이메일').press('Enter')
  await expect(page.getByLabel('2번째 이름')).toBeFocused()

  // 엑셀에서 복사한 것처럼 탭 구분 여러 줄(이미 초대한 사람, 이메일 오류 포함)을 붙여 넣는다
  await page.evaluate(() => {
    const el = document.querySelector<HTMLInputElement>('input[data-cell="1-name"]')!
    const dt = new DataTransfer()
    dt.setData('text', '김영희\tyounghee@example.test\n기존\told@example.test\n오류\tnot-an-email')
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }))
  })
  await expect(page.getByLabel('2번째 이름')).toHaveValue('김영희')
  await expect(page.getByLabel('4번째 이메일')).toHaveValue('not-an-email')
  await expect(table.getByRole('row').nth(3)).toContainText('이미 초대됨')
  await expect(table.getByRole('row').nth(4)).toContainText('형식 오류')

  await page.getByRole('button', { name: '4번째 행 삭제' }).click()
  await expect(page.getByLabel('4번째 이름')).toHaveCount(0)

  await page.getByRole('button', { name: '2명 초대하기' }).click()
  await expect.poll(() => added.length).toBe(1)
  expect(JSON.stringify(added[0])).toContain('gildong@example.test')
  expect(JSON.stringify(added[0])).toContain('younghee@example.test')
  expect(JSON.stringify(added[0])).not.toContain('old@example.test')
  // 등록하면 빈 표 한 줄로 돌아간다
  await expect(page.getByLabel('1번째 이름')).toHaveValue('')
  await expect(page.getByLabel('2번째 이름')).toHaveCount(0)
})

test('@shot 문의 끌어놓기 칸과 대상자 표 스크린샷', async ({ page }, info) => {
  await page.goto('/signup?type=company')
  await expect(page.getByText('파일을 끌어다 놓거나 눌러서 고르세요')).toBeVisible()
  await page.screenshot({ path: `.shots/ui-input-fixes/inquiry-${info.project.name}.png`, fullPage: true })

  await sessionSetup(page)
  await page.goto('/console/sessions/7?tab=participants')
  await page.getByLabel('1번째 이름').fill('홍길동')
  await page.getByLabel('1번째 이메일').fill('gildong')
  await page.getByRole('button', { name: '행 추가' }).click()
  await page.screenshot({ path: `.shots/ui-input-fixes/participants-${info.project.name}.png`, fullPage: true })
})
