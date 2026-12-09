// 실전에서 은퇴해 자가진단으로 옮겨 온 과제의 출신 표시: 응시자 자가진단 목록의 "기출 과제" 배지(줄 높이 그대로)와 필터 칩, 관리자 과제 상세의 원본 링크
import { expect, test } from '@playwright/test'
import { mockApi, TASKS as CONSOLE_TASKS } from './mock'

const TASKS = [
  { id: 'A1', type: 'dev', title: '로그 파서', minutes: 20, status: 'OPEN' },
  { id: 'A2', type: 'dev', title: '옮겨 온 재고 과제', minutes: 40, status: 'OPEN', origin: 'LIVE_RETIRED' },
  { id: 'B1', type: 'biz', title: '신규 기능 기획안', minutes: 40, status: 'OPEN', origin: null },
]
const detail = (id: string) => ({
  ...TASKS.find((t) => t.id === id),
  description: ['설명'],
  requirements: [],
  notes: [],
  followUps: [],
  openFile: 'Main.java',
  editableFile: null,
})

test('자가진단 목록: 기출 과제에만 배지가 붙고, 올리면 설명이 뜨고, 줄 높이는 그대로다', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await mockApi(page)
  await page.route(
    (u) => u.pathname === '/api/tasks' || u.pathname.startsWith('/api/tasks/'),
    (r) => {
      const p = new URL(r.request().url()).pathname
      return r.fulfill({ json: p === '/api/tasks' ? TASKS : detail(p.split('/').pop()!) })
    },
  )
  await page.goto('/tasks')
  const rows = page.locator('main ul > li')
  await expect(rows).toHaveCount(2) // 기본 직군은 개발
  const badges = page.getByTestId('origin-badge')
  await expect(badges).toHaveCount(1)
  await expect(badges).toHaveText(/기출 과제/)
  await expect(badges).toHaveAttribute('title', '기업 실전 시험에 출제됐던 과제예요')
  await expect(rows.filter({ hasText: '옮겨 온 재고 과제' }).getByTestId('origin-badge')).toHaveCount(1)
  const heights = await rows.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)))
  expect(new Set(heights).size).toBe(1)

  // 기출 과제만 모아 보는 칩
  const chip = page.getByTestId('origin-chip')
  await expect(chip).toHaveAttribute('aria-pressed', 'false')
  await chip.click()
  await expect(chip).toHaveAttribute('aria-pressed', 'true')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('옮겨 온 재고 과제')
  await chip.click()
  await expect(rows).toHaveCount(2)
})

test('자가진단 목록: 기출 과제가 하나도 없으면 칩이 없다', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await mockApi(page)
  const plain = TASKS.filter((t) => !t.origin)
  await page.route(
    (u) => u.pathname === '/api/tasks' || u.pathname.startsWith('/api/tasks/'),
    (r) => {
      const p = new URL(r.request().url()).pathname
      return r.fulfill({ json: p === '/api/tasks' ? plain : detail(p.split('/').pop()!) })
    },
  )
  await page.goto('/tasks')
  await expect(page.locator('main ul > li')).toHaveCount(1)
  await expect(page.getByTestId('origin-chip')).toHaveCount(0)
})

test('관리자 과제 상세: originTaskCode 가 있으면 "실전 과제 X에서 옮김" 링크, 없으면 표시 없음', async ({ page }) => {
  await mockApi(page)
  const base = CONSOLE_TASKS[0]
  await page.route(
    (u) => u.pathname === `/api/console/tasks/${base.id}`,
    (r) =>
      r.fulfill({
        json: {
          summary: { ...base, originTaskCode: 'L-12' },
          definition: {
            id: base.id,
            title: base.title,
            description: [],
            requirements: [],
            notes: [],
            followUps: [],
            d4Minutes: null,
            requiredHeadings: null,
          },
        },
      }),
  )
  await page.goto(`/console/tasks/${base.id}`)
  const link = page.getByTestId('origin-link')
  await expect(link).toHaveText('기출: 실전 과제 L-12에서 옮김')
  await expect(link).toHaveAttribute('href', '/console/tasks/L-12')

  const other = CONSOLE_TASKS[1]
  await page.goto(`/console/tasks/${other.id}`)
  await expect(page.getByRole('heading', { name: other.title })).toBeVisible()
  await expect(page.getByTestId('origin-link')).toHaveCount(0)
})
