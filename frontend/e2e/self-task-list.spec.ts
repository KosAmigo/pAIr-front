// 자가진단 과제 목록(/tasks): 전체, 개발, 비개발 탭과 검색, 시간 칩, 카드 격자
import { expect, test } from '@playwright/test'
import { mockApi } from './mock'

const TASKS = [
  { id: 'A1', type: 'dev', title: '로그 파서', minutes: 20, status: 'OPEN', competencies: ['control', 'AI 활용력', 'delivery'] },
  { id: 'A2', type: 'dev', title: '주문 취소 재고', minutes: 40, status: 'OPEN' },
  { id: 'A3', type: 'dev', title: '쿠폰 할인 계산', minutes: 60, status: 'OPEN' },
  { id: 'B1', type: 'biz', title: '신규 기능 기획안', minutes: 40, status: 'OPEN' },
  { id: 'B2', type: 'biz', title: '캠페인 기획안', minutes: 60, status: 'OPEN' },
]
const SUMMARY: Record<string, string> = { A2: '취소하면 재고가 돌아와야 한다', B1: '로그인 개선안을 쓴다' }
const detail = (id: string) => ({ ...TASKS.find((t) => t.id === id), description: [SUMMARY[id] ?? '설명'], requirements: [], notes: [], followUps: [], openFile: 'Main.java', editableFile: null })

test('탭으로 직군을 나누고, 검색은 탭과 상관없이 전체에서 찾는다', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await mockApi(page)
  await page.route((u) => u.pathname === '/api/tasks' || u.pathname.startsWith('/api/tasks/'), (r) => {
    const p = new URL(r.request().url()).pathname
    return r.fulfill({ json: p === '/api/tasks' ? TASKS : detail(p.split('/').pop()!) })
  })
  await page.goto('/tasks')
  const rows = page.locator('main ul > li')
  await expect(page.getByRole('tab')).toHaveText(['전체5', '개발3', '비개발2'])
  await expect(rows).toHaveCount(5)

  await page.getByRole('tab', { name: /^비개발/ }).click()
  await expect(rows).toHaveCount(2)
  await expect(page.getByRole('tab', { name: /^비개발/ })).toHaveAttribute('aria-selected', 'true')

  // 비개발 탭이어도 검색은 개발 과제까지 찾고, 결과 개수를 보여 준다
  await page.getByRole('searchbox', { name: '과제 검색' }).fill('로그')
  await expect(rows).toHaveCount(2)
  await expect(page.getByRole('heading', { name: /검색 결과/ })).toContainText('2개')
  await expect(rows.filter({ hasText: '로그 파서' })).toHaveCount(1)
  await expect(rows.filter({ hasText: '신규 기능 기획안' })).toHaveCount(1)

  await page.getByRole('searchbox', { name: '과제 검색' }).fill('없는말')
  await expect(rows).toHaveCount(0)
  await expect(page.getByText('검색어에 맞는 과제가 없습니다')).toBeVisible()

  await page.getByRole('button', { name: '검색어 지우기' }).click()
  await expect(rows).toHaveCount(2)
})

test('시간 칩은 여러 개를 고르고, 과제 카드는 작고 나란히 놓인다', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await mockApi(page)
  await page.route((u) => u.pathname === '/api/tasks' || u.pathname.startsWith('/api/tasks/'), (r) => {
    const p = new URL(r.request().url()).pathname
    return r.fulfill({ json: p === '/api/tasks' ? TASKS : detail(p.split('/').pop()!) })
  })
  await page.goto('/tasks')
  const rows = page.locator('main ul > li')
  await expect(rows).toHaveCount(5)
  const time = page.getByRole('group', { name: '시간' })
  await time.getByRole('button', { name: '40분' }).click()
  await expect(rows).toHaveCount(3)
  await time.getByRole('button', { name: '20분' }).click()
  await expect(rows).toHaveCount(2)
  // 전부 끄면 전부 켠 상태로 돌아간다
  await time.getByRole('button', { name: '60분' }).click()
  await expect(rows).toHaveCount(5)
  // 카드 격자: 카드는 작고(제목 두 줄까지 담아도 150px 이하), 한 줄에 둘 이상 나란히 놓인다
  const box = (await rows.nth(0).boundingBox())!
  const next = (await rows.nth(1).boundingBox())!
  expect(box.height).toBeLessThanOrEqual(150)
  expect(Math.abs(next.y - box.y)).toBeLessThan(2)
  expect(next.x).toBeGreaterThan(box.x + box.width - 1)
})

test('카드에 핵심 역량 2개를 칩으로 보이고, 넓을수록 한 줄에 더 많이 놓인다', async ({ page }) => {
  await mockApi(page)
  await page.route((u) => u.pathname === '/api/tasks' || u.pathname.startsWith('/api/tasks/'), (r) => {
    const p = new URL(r.request().url()).pathname
    return r.fulfill({ json: p === '/api/tasks' ? TASKS : detail(p.split('/').pop()!) })
  })
  const rows = page.locator('main ul > li')
  const perLine = async () => {
    // 카드 높이가 같아 첫 카드와 같은 줄에 있는 카드 수 (등장 모션 중에도 흔들리지 않게 격자 열 수로 센다)
    return rows.evaluateAll((els) => getComputedStyle(els[0].parentElement!).gridTemplateColumns.split(' ').length)
  }
  await page.setViewportSize({ width: 1500, height: 900 })
  await page.goto('/tasks')
  await expect(rows).toHaveCount(5)
  await expect(rows.first().getByRole('list', { name: '핵심 역량' }).getByRole('listitem')).toHaveText(['AI 통제력', 'AI 활용력'])
  await expect(rows.nth(1).getByRole('list', { name: '핵심 역량' })).toHaveCount(0)
  expect(await perLine()).toBe(5)
  await page.setViewportSize({ width: 1300, height: 900 })
  expect(await perLine()).toBe(4)
  await page.setViewportSize({ width: 700, height: 900 })
  expect(await perLine()).toBe(2)
})
