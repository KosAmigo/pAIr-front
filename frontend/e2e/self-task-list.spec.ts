// 자가진단 과제 목록(/tasks): 개발, 비개발 탭과 검색, 시간 칩, 정렬, 카드 격자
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
const detail = (id: string) => ({
  ...TASKS.find((t) => t.id === id),
  description: [SUMMARY[id] ?? '설명'],
  requirements: [],
  notes: [],
  followUps: [],
  openFile: 'Main.java',
  editableFile: null,
})

test('탭으로 직군을 나누고, 검색은 탭과 상관없이 전체에서 찾는다', async ({ page }) => {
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
  // 전체 탭은 없고, 기본은 개발
  await expect(page.getByRole('tab')).toHaveText(['개발3', '비개발2'])
  await expect(page.getByRole('tab', { name: /^전체/ })).toHaveCount(0)
  await expect(page.getByRole('tab', { name: /^개발/ })).toHaveAttribute('aria-selected', 'true')
  await expect(rows).toHaveCount(3)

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
  await page.route(
    (u) => u.pathname === '/api/tasks' || u.pathname.startsWith('/api/tasks/'),
    (r) => {
      const p = new URL(r.request().url()).pathname
      return r.fulfill({ json: p === '/api/tasks' ? TASKS : detail(p.split('/').pop()!) })
    },
  )
  await page.goto('/tasks')
  const rows = page.locator('main ul > li')
  await expect(rows).toHaveCount(3)
  const time = page.getByRole('group', { name: '시간' })
  await time.getByRole('button', { name: '40분' }).click()
  await expect(rows).toHaveCount(2)
  await time.getByRole('button', { name: '20분' }).click()
  await expect(rows).toHaveCount(1)
  // 전부 끄면 전부 켠 상태로 돌아간다
  await time.getByRole('button', { name: '60분' }).click()
  await expect(rows).toHaveCount(3)
  // 카드 격자: 카드는 작고(윗줄, 제목 두 줄, 칩, 아랫줄을 담아도 200px 이하, 내용과 상관없이 높이 같음), 한 줄에 둘 이상 나란히 놓인다
  const box = (await rows.nth(0).boundingBox())!
  const next = (await rows.nth(1).boundingBox())!
  expect(box.height).toBeLessThanOrEqual(200)
  expect(next.height).toBeCloseTo(box.height, 0)
  expect(Math.abs(next.y - box.y)).toBeLessThan(2)
  expect(next.x).toBeGreaterThan(box.x + box.width - 1)
})

test('카드에 핵심 역량 2개를 칩으로 보이고, 넓을수록 한 줄에 더 많이 놓인다', async ({ page }) => {
  await mockApi(page)
  await page.route(
    (u) => u.pathname === '/api/tasks' || u.pathname.startsWith('/api/tasks/'),
    (r) => {
      const p = new URL(r.request().url()).pathname
      return r.fulfill({ json: p === '/api/tasks' ? TASKS : detail(p.split('/').pop()!) })
    },
  )
  const rows = page.locator('main ul > li')
  const perLine = async () => {
    // 카드 높이가 같아 첫 카드와 같은 줄에 있는 카드 수 (등장 모션 중에도 흔들리지 않게 격자 열 수로 센다)
    return rows.evaluateAll((els) => getComputedStyle(els[0].parentElement!).gridTemplateColumns.split(' ').length)
  }
  // 아랫줄 칸(별점 칸 포함)이 들어가도록 카드 폭을 약 298px 아래로 줄이지 않아서, 가장 넓어도 4열이다
  await page.setViewportSize({ width: 1500, height: 900 })
  await page.goto('/tasks')
  await expect(rows).toHaveCount(3)
  await expect(rows.first().getByRole('list', { name: '핵심 역량' }).getByRole('listitem')).toHaveText(['AI 통제력', 'AI 활용력'])
  await expect(rows.nth(1).getByRole('list', { name: '핵심 역량' })).toHaveCount(0)
  expect(await perLine()).toBe(4)
  await page.setViewportSize({ width: 1100, height: 900 })
  expect(await perLine()).toBe(3)
  await page.setViewportSize({ width: 700, height: 900 })
  expect(await perLine()).toBe(2)
})

test('문제 건의 창은 카드 밖(화면 가운데)에 뜨고, 마우스 클릭으로 보낸다', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await mockApi(page)
  await page.route(
    (u) => u.pathname === '/api/tasks' || u.pathname.startsWith('/api/tasks/'),
    (r) => {
      const p = new URL(r.request().url()).pathname
      return r.fulfill({ json: p === '/api/tasks' ? TASKS : detail(p.split('/').pop()!) })
    },
  )
  const sent: unknown[] = []
  await page.route(
    (u) => u.pathname === '/api/task-issues',
    (r) => {
      sent.push(r.request().postDataJSON())
      return r.fulfill({ json: { id: 1 } })
    },
  )
  await page.goto('/tasks')
  await page.getByRole('button', { name: '로그 파서 문제 건의하기' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('textbox', { name: /건의 내용/ }).fill('예시 설명이 더 필요합니다')
  // 카드의 hover·active 효과 안에 창이 그려지면, 마우스를 올리는 순간 창이 카드 크기로 접혀 클릭이 빗나간다.
  // locator.click 은 맞을 때까지 다시 시도해 이 문제를 지나치므로, 마우스를 직접 옮겨 누른다.
  await page.mouse.move(1, 1)
  const send = dialog.getByRole('button', { name: '건의 보내기' })
  const box = (await send.boundingBox())!
  for (let i = 0; i < 4; i += 1) {
    await page.mouse.move(box.x + box.width / 2 + i, box.y + box.height / 2)
    await page.waitForTimeout(250)
    expect((await send.boundingBox())!.width).toBe(box.width)
  }
  await page.mouse.down()
  await page.mouse.up()
  await expect(dialog.getByText('건의를 접수했어요')).toBeVisible()
  expect(sent).toHaveLength(1)
})
