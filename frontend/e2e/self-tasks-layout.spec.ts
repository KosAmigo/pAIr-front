// 자가진단 과제 화면 배치(추천, 티어가 맨 위, 탭과 시간 필터가 목록 바로 위), 개수 폭 고정, 페이지 나누기(자가진단, 콘솔)
import { expect, test } from '@playwright/test'
import { mockApi, TASKS as CONSOLE_TASKS } from './mock'

// 개발 26개(9개 아님: 두 자리), 비개발 3개(한 자리) → 탭 개수 자리수가 서로 다르다
const SELF = [
  ...Array.from({ length: 26 }, (_, i) => ({ id: `D${i + 1}`, type: 'dev', title: `개발 과제 ${i + 1}`, minutes: 40, status: 'OPEN' })),
  ...Array.from({ length: 3 }, (_, i) => ({ id: `B${i + 1}`, type: 'biz', title: `비개발 과제 ${i + 1}`, minutes: 40, status: 'OPEN' })),
]
const detail = (id: string) => ({
  ...SELF.find((t) => t.id === id),
  description: ['설명'],
  requirements: [],
  notes: [],
  followUps: [],
  openFile: 'Main.java',
  editableFile: null,
})

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await mockApi(page)
  await page.route(
    (u) => u.pathname === '/api/tasks' || u.pathname.startsWith('/api/tasks/'),
    (r) => {
      const p = new URL(r.request().url()).pathname
      return r.fulfill({ json: p === '/api/tasks' ? SELF : detail(p.split('/').pop()!) })
    },
  )
})

test('추천과 티어가 맨 위, 직군 탭과 시간 필터가 그 아래, 목록이 맨 아래에 놓인다', async ({ page }) => {
  await page.goto('/tasks')
  const featured = page.getByRole('region', { name: '추천 과제' })
  const tabs = page.getByRole('tablist', { name: '직군' })
  const time = page.getByRole('group', { name: '시간' })
  const list = page.locator('main ul > li').first()
  await expect(featured).toBeVisible()
  await expect(list).toBeVisible()
  const y = async (l: typeof featured) => (await l.boundingBox())!.y
  expect(await y(featured)).toBeLessThan(await y(tabs))
  expect(await y(tabs)).toBeLessThan(await y(list))
  expect(Math.abs((await y(tabs)) - (await y(time)))).toBeLessThan(40)
})

test('좁은 화면에서도 추천, 탭, 목록 순서가 같다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/tasks')
  const featured = page.getByRole('region', { name: '추천 과제' })
  const tabs = page.getByRole('tablist', { name: '직군' })
  const list = page.locator('main ul > li').first()
  await expect(list).toBeVisible()
  const y = async (l: typeof featured) => (await l.boundingBox())!.y
  expect(await y(featured)).toBeLessThan(await y(tabs))
  expect(await y(tabs)).toBeLessThan(await y(list))
})

test('탭 개수가 한 자리여도 두 자리여도 탭 폭이 같고, 탭을 바꿔도 시간 필터가 움직이지 않는다', async ({ page }) => {
  await page.goto('/tasks')
  const tab = (name: RegExp) => page.getByRole('tab', { name })
  await expect(tab(/^비개발/)).toBeVisible()
  const dev = await tab(/^개발/).boundingBox()
  const biz = await tab(/^비개발/).boundingBox()
  // 비개발은 글자가 한 자 더 길 뿐 개수 칸 폭은 같다: 두 탭의 폭 차이는 글자 한 자(20px 안쪽)
  expect(Math.abs(biz!.width - dev!.width)).toBeLessThan(24)
  const count = (name: RegExp) => tab(name).locator('span.w-7')
  expect((await count(/^개발/).boundingBox())!.width).toBeCloseTo((await count(/^비개발/).boundingBox())!.width, 0)
  const time = page.getByRole('group', { name: '시간' })
  const before = await time.boundingBox()
  await tab(/^비개발/).click()
  await expect(tab(/^비개발/)).toHaveAttribute('aria-selected', 'true')
  const after = await time.boundingBox()
  expect(after!.x).toBe(before!.x)
  expect(after!.width).toBe(before!.width)
  // 시간 필터를 켜고 꺼도 폭이 그대로다
  const row = page.getByRole('tablist', { name: '직군' })
  const rowBefore = await row.boundingBox()
  await time.getByRole('button', { name: '20분' }).click()
  await time.getByRole('button', { name: '20분' }).click()
  expect((await row.boundingBox())!.width).toBe(rowBefore!.width)
})

test('직군 탭 묶음의 그림자가 래퍼에 잘리지 않고, 개수는 이름 바로 옆에 붙는다', async ({ page }) => {
  for (const width of [1440, 1280, 375]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/tasks')
    const tabs = page.getByRole('tablist', { name: '직군' })
    await expect(tabs).toBeVisible()
    const wrap = await tabs.evaluate((el) => {
      const p = el.parentElement!
      const s = getComputedStyle(p)
      const a = el.getBoundingClientRect()
      const b = p.getBoundingClientRect()
      return {
        overflowX: s.overflowX,
        left: a.left - b.left,
        top: a.top - b.top,
        right: b.right - a.right,
        bottom: b.bottom - a.bottom,
      }
    })
    if (width >= 640) {
      // 넓은 화면에서는 자르는 래퍼가 아예 없다
      expect(wrap.overflowX).toBe('visible')
    } else {
      // 휴대폰에서는 스크롤 래퍼가 있지만 그림자가 들어갈 여백(좌우 16px, 위아래 24px 이상)이 있다
      expect(wrap.overflowX).toBe('auto')
      expect(wrap.left).toBeGreaterThanOrEqual(16)
      expect(wrap.top).toBeGreaterThanOrEqual(24)
      expect(wrap.bottom).toBeGreaterThanOrEqual(24)
    }
  }
  // 개수 숫자는 개수 칸의 왼쪽 끝에 붙는다(가운데 정렬로 떠 보이지 않는다)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/tasks')
  const box = page.getByRole('tab', { name: /^개발/ }).locator('span.w-7')
  await expect(box).toBeVisible()
  const gap = await box.evaluate((el) => el.firstElementChild!.getBoundingClientRect().left - el.getBoundingClientRect().left)
  expect(gap).toBeLessThan(1)
})

test('자가진단 목록은 20개씩 나뉘고, 탭을 바꾸면 1쪽으로 돌아간다', async ({ page }) => {
  await page.goto('/tasks')
  const rows = page.locator('main ul > li')
  const pager = page.getByRole('navigation', { name: '과제 페이지' })
  await expect(rows).toHaveCount(20)
  await expect(pager).toBeVisible()
  await pager.getByRole('button', { name: '2쪽' }).click()
  await expect(pager.getByRole('button', { name: '2쪽' })).toHaveAttribute('aria-current', 'page')
  await expect(rows).toHaveCount(9)
  await page.getByRole('tab', { name: /^비개발/ }).click()
  await expect(rows).toHaveCount(3)
  // 한 쪽뿐이면 쪽수 표시가 없다
  await expect(pager).toHaveCount(0)
  await page.getByRole('tab', { name: /^전체/ }).click()
  await expect(rows).toHaveCount(20)
  await expect(pager.getByRole('button', { name: '1쪽' })).toHaveAttribute('aria-current', 'page')
})

test('콘솔 과제 목록도 20개씩 나뉘고, 탭을 바꾸면 1쪽으로 돌아간다', async ({ page }) => {
  const many = Array.from({ length: 25 }, (_, i) => ({
    ...CONSOLE_TASKS[1],
    id: `P${i + 1}`,
    title: `자가진단 과제 ${i + 1}`,
    status: 'OPEN',
  }))
  await page.route(
    (u) => u.pathname === '/api/console/tasks',
    (r) => r.fulfill({ json: [...many, CONSOLE_TASKS[4]] }),
  )
  await page.goto('/console/tasks')
  await page.getByRole('tab', { name: /^자가진단/ }).click()
  const cards = page.locator('main ul h3')
  const pager = page.getByRole('navigation', { name: '과제 페이지' })
  await expect(cards).toHaveCount(20)
  await pager.getByRole('button', { name: '2쪽' }).click()
  await expect(cards).toHaveCount(5)
  await page.getByRole('tab', { name: /^검수 전/ }).click()
  await expect(cards).toHaveCount(1)
  await expect(pager).toHaveCount(0)
  await page.getByRole('tab', { name: /^자가진단/ }).click()
  await expect(cards).toHaveCount(20)
  await expect(pager.getByRole('button', { name: '1쪽' })).toHaveAttribute('aria-current', 'page')
})
