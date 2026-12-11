// 과제 목록에서 도전을 눌렀는데 크레딧이 모자라면(서버 402) 화면을 넘기지 않고 그 자리에 창을 띄운다.
// 충분하면 응시를 만든 뒤 바로 응시 화면으로 간다. 새 탭·직군 링크로 /exam/new 에 들어와도 같은 창을 쓴다.
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './mock'

const USER = {
  id: 7,
  email: 'user@example.test',
  name: '응시자',
  role: 'USER' as const,
  companyId: null,
  companyName: null,
  emailVerified: true,
}
const TASKS = [{ id: 'order-deadlock', type: 'dev', title: '주문 처리 장애 원인 분석', minutes: 60, status: 'OPEN' }]
const SHORTAGE = '크레딧이 부족합니다. 필요: 100, 잔액: 5'

// 화면 잔액(balance)과 서버가 보는 잔액(serverBalance)을 따로 줄 수 있다(다른 탭에서 쓴 경우)
async function setup(
  page: Page,
  balance: number,
  user: Omit<typeof USER, 'role'> & { role: 'USER' | 'ADMIN' } = USER,
  serverBalance = balance,
) {
  await mockApi(page, user)
  const starts: string[] = []
  await page.route(
    (url) => url.pathname === '/api/credits',
    (route) => route.fulfill({ json: { balance } }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts',
    (route) => {
      if (route.request().method() !== 'POST') return route.fulfill({ json: [] })
      starts.push(route.request().postDataJSON().taskId)
      return serverBalance < 100
        ? route.fulfill({ status: 402, json: { message: SHORTAGE } })
        : route.fulfill({ json: { attemptId: 'a-new' } })
    },
  )
  await page.route(
    (url) => url.pathname === '/api/tasks' || url.pathname.startsWith('/api/tasks/'),
    (route) => {
      const path = new URL(route.request().url()).pathname
      if (path === '/api/tasks') return route.fulfill({ json: TASKS })
      return route.fulfill({
        json: {
          ...TASKS[0],
          description: ['어제 21시부터 주문 생성이 간헐적으로 멈췄습니다.'],
          requirements: [],
          notes: [],
          followUps: [],
          openFile: 'Main.java',
          editableFile: null,
        },
      })
    },
  )
  return { starts }
}

const CONFIRM = '자가진단 응시를 시작할까요?'

test('잔액이 모자라면 확인 창에서 서버에 묻기 전에 막고 충전 링크를 보인다', async ({ page }) => {
  const { starts } = await setup(page, 5)
  await page.goto('/tasks')
  await page.getByRole('link', { name: /지금 도전하기/ }).click()

  const dialog = page.getByRole('dialog', { name: CONFIRM })
  await expect(dialog).toContainText('100 크레딧')
  await expect(dialog).toContainText('모자랍니다')
  await expect(dialog.getByRole('button', { name: /확인/ })).toHaveCount(0)
  expect(starts).toEqual([])

  // 취소하면 목록 그대로, 충전하러 가기는 충전 화면으로
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await page.getByRole('link', { name: /지금 도전하기/ }).click()
  await page.getByRole('dialog').getByRole('link', { name: '충전하러 가기' }).click()
  await expect(page).toHaveURL(/\/credits$/)
})

test('잔액이 충분하면 비용과 잔액을 보여 주고, 취소는 아무것도 만들지 않고, 확인하면 응시를 만든다', async ({ page }) => {
  const { starts } = await setup(page, 250)
  await page.goto('/tasks')
  await page.getByRole('link', { name: /지금 도전하기/ }).click()

  const dialog = page.getByRole('dialog', { name: CONFIRM })
  await expect(dialog.getByText('지금 잔액')).toBeVisible()
  await expect(dialog.getByText('쓰고 난 뒤 잔액')).toBeVisible()
  await expect(dialog).toContainText('150')
  await expect(dialog.getByRole('button', { name: '취소' })).toBeFocused()
  await dialog.getByRole('button', { name: '취소' }).click()
  await expect(dialog).toHaveCount(0)
  expect(starts).toEqual([])

  await page.getByRole('link', { name: /지금 도전하기/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: '확인, 100 크레딧 사용' }).click()
  await expect(page).toHaveURL(/\/exam\/a-new$/)
  expect(starts).toEqual(['order-deadlock'])
})

test('관리자는 확인 창 없이 바로 시작한다', async ({ page }) => {
  // 관리자는 잔액이 0이어도 서버가 거절하지 않는다
  const { starts } = await setup(page, 0, { ...USER, role: 'ADMIN' }, 100)
  await page.goto('/exam/new?task=order-deadlock')
  await expect(page).toHaveURL(/\/exam\/a-new$/)
  expect(starts).toEqual(['order-deadlock'])
})

test('/exam/new 로 바로 들어와도 확인을 거치고, 서버가 402 로 거절하면 안내 창을 띄우며 닫으면 과제 목록으로 간다', async ({ page }) => {
  // 화면 잔액은 충분하지만 다른 탭에서 써서 서버 잔액은 모자란 경우
  const { starts } = await setup(page, 100, USER, 5)
  await page.goto('/exam/new?task=order-deadlock')
  expect(starts).toEqual([])
  await page.getByRole('dialog', { name: CONFIRM }).getByRole('button', { name: '확인, 100 크레딧 사용' }).click()

  const dialog = page.getByRole('dialog', { name: '크레딧이 부족합니다' })
  await expect(dialog).toContainText('필요: 100, 잔액: 5')
  await dialog.getByRole('button', { name: '닫기', exact: true }).click()
  await expect(page).toHaveURL(/\/tasks$/)
})
