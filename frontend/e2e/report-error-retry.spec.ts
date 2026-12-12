// 채점 ERROR 리포트: 다시 채점을 누르기 직전에 상태를 한 번 더 읽고, 이미 DONE 이면 다시 채점을 보내지 않는다.
import { expect, test, type Page } from '@playwright/test'
import type { AuthUser } from '../src/auth/auth'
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

const ERROR_BODY = { status: 'ERROR', error: '채점 모델 응답이 없습니다', report: null }

async function setup(page: Page, reads: object[]) {
  const rescores: string[] = []
  let n = 0
  await mockApi(page, USER)
  await page.route('**/api/credits', (route) => route.fulfill({ json: { balance: 100 } }))
  await page.route(
    (url) => url.pathname === '/api/attempts/101/report',
    (route) => route.fulfill({ json: reads[Math.min(n++, reads.length - 1)] }),
  )
  await page.route(
    (url) => url.pathname === '/api/attempts/101/rescore',
    (route) => {
      rescores.push(route.request().method())
      return route.fulfill({ json: { status: 'SCORING' } })
    },
  )
  await page.goto('/report/101')
  return rescores
}

test('ERROR 에서 다시 채점을 누르면 채점을 요청하고 채점 중 화면으로 바뀐다', async ({ page }) => {
  const rescores = await setup(page, [ERROR_BODY, ERROR_BODY, { status: 'SCORING', error: null, report: null }])
  await expect(page.getByText('채점하지 못했습니다')).toBeVisible()
  await page.getByRole('button', { name: '다시 채점' }).click()
  await expect(page.getByText('채점하고 있습니다')).toBeVisible()
  expect(rescores).toEqual(['POST'])
})

test('누르기 직전에 이미 채점 중이면 다시 채점을 보내지 않고 화면만 바꾼다', async ({ page }) => {
  const rescores = await setup(page, [ERROR_BODY, { status: 'SCORING', error: null, report: null }])
  await expect(page.getByText('채점하지 못했습니다')).toBeVisible()
  await page.getByRole('button', { name: '다시 채점' }).click()
  await expect(page.getByText('채점하고 있습니다')).toBeVisible()
  expect(rescores).toEqual([])
})
