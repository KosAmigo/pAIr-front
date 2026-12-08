// 대상자 파일 끌어놓기: 회차 만들기, 회차 상세. 놓을 곳 표시, 잘못된 파일 안내, 영역 밖 드롭은 브라우저 기본 동작 막기.
import { expect, test, type Locator, type Page } from '@playwright/test'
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
  participants: 0,
  entered: 0,
  submitted: 0,
  canceledAt: null,
  unreviewedEvents: 0,
  createdAt: '2026-01-01T00:00:00Z',
}
type Drop = { name: string }[]

/** 파일을 끌어 영역에 놓는 이벤트를 만든다. 반환값: drop 이벤트가 기본 동작 취소(preventDefault)됐는지 */
async function dragDrop(target: Locator, files: Drop, { drop = true } = {}) {
  return target.evaluate(
    (el, { files, drop }) => {
      const dt = new DataTransfer()
      for (const f of files) dt.items.add(new File(['이름,이메일\n김,a@b.co\n'], f.name))
      const fire = (type: string) => {
        const e = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt })
        el.dispatchEvent(e)
        return e.defaultPrevented
      }
      fire('dragenter')
      fire('dragover')
      return drop ? fire('drop') : false
    },
    { files, drop },
  )
}

async function setup(page: Page) {
  await mockApi(page, manager)
  await page.route(
    (url) => url.pathname === '/api/credits',
    (r) => r.fulfill({ json: { balance: 0 } }),
  )
  await page.route(
    (url) => url.pathname === '/api/console/tasks',
    (r) => r.fulfill({ json: [] }),
  )
}

test('회차 상세: 끄는 동안 표시되고, csv를 놓으면 미리 보기 요청을 보낸다', async ({ page }) => {
  await setup(page)
  const imports: string[] = []
  await page.route(
    (url) => url.pathname === '/api/console/sessions/7',
    (r) => r.fulfill({ json: { session, serverNow: new Date().toISOString(), closedAt: null, participants: [] } }),
  )
  await page.route(
    (url) => url.pathname === '/api/console/sessions/7/participants/csv',
    (r) => {
      imports.push(r.request().url())
      return r.fulfill({ json: { added: 1, rejected: [] } })
    },
  )
  await page.goto('/console/sessions/7')
  await page.getByRole('tab', { name: /대상자/ }).click()
  const section = page.locator('section', { hasText: '대상자 추가' })
  await expect(section).toBeVisible()

  await dragDrop(section, [{ name: 'a.csv' }], { drop: false })
  await expect(page.getByText('여기에 놓으면 엑셀·CSV를 올립니다.')).toBeVisible()
  await page.screenshot({ path: '.shots/file-drop/detail-dragging.png' })

  expect(await dragDrop(section, [{ name: 'a.csv' }])).toBe(true)
  await expect.poll(() => imports.length).toBe(1)
  expect(imports[0]).toContain('dryRun=true')
  await expect(page.getByText('여기에 놓으면 엑셀·CSV를 올립니다.')).toHaveCount(0)

  await dragDrop(section, [{ name: 'a.txt' }])
  await expect(page.getByRole('alert').filter({ hasText: '.csv 또는 .xlsx' })).toBeVisible()
  await dragDrop(section, [{ name: 'a.csv' }, { name: 'b.csv' }])
  await expect(page.getByRole('alert').filter({ hasText: '하나만' })).toBeVisible()
  expect(imports).toHaveLength(1)
})

test('회차 만들기: csv를 놓으면 미리 보기가 뜨고, 영역 밖 드롭은 브라우저가 열지 않게 막는다', async ({ page }) => {
  await setup(page)
  await page.goto('/console/sessions/new')
  await expect(page.getByRole('heading', { name: '회차 만들기' })).toBeVisible()
  const zone = page.locator('label', { hasText: '엑셀·CSV 올리기' }).locator('..')

  await dragDrop(zone, [{ name: 'a.xlsx' }], { drop: false })
  await expect(page.getByText('여기에 놓으면 엑셀·CSV를 올립니다.')).toBeVisible()
  await page.screenshot({ path: '.shots/file-drop/new-dragging.png' })

  await dragDrop(zone, [{ name: 'list.csv' }])
  await expect(page.getByText('list.csv')).toBeVisible()

  await dragDrop(zone, [{ name: 'x.png' }])
  await expect(page.getByRole('alert').filter({ hasText: '.csv 또는 .xlsx' })).toBeVisible()

  expect(await dragDrop(page.locator('body'), [{ name: 'a.csv' }])).toBe(true)
})
