// 자가진단 과제 목록(/tasks)의 정렬: 티어순, 인기순, 평점순과 방향, 주소 유지, 쪽 초기화, 버튼 폭 고정
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './mock'

const base = { minutes: 40, status: 'OPEN' }
const FILLER = Array.from({ length: 22 }, (_, i) => ({
  ...base,
  id: `Z${i}`,
  type: 'dev',
  title: `필러 ${String(i).padStart(2, '0')}`,
  tier: null,
  people: 0,
}))
const TASKS = [
  { ...base, id: 'D1', type: 'dev', title: '가 과제', tier: 'GOLD', ratedCount: 9, people: 5, averageStars: 4.0, starCount: 5 },
  { ...base, id: 'D2', type: 'dev', title: '나 과제', tier: 'BRONZE', ratedCount: 9, people: 50, averageStars: 4.5, starCount: 4 },
  { ...base, id: 'D3', type: 'dev', title: '다 과제', tier: 'DIAMOND', ratedCount: 9, people: 20, averageStars: 3.0, starCount: 3 },
  { ...base, id: 'D4', type: 'dev', title: '라 과제', tier: null, people: 0, averageStars: null, starCount: 1 },
  ...FILLER,
  { ...base, id: 'B1', type: 'biz', title: '마 기획', tier: 'SILVER', ratedCount: 9, people: 7, averageStars: 3.5, starCount: 3 },
  { ...base, id: 'B2', type: 'biz', title: '바 기획', tier: 'MASTER', ratedCount: 9, people: 70, averageStars: 4.9, starCount: 8 },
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

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await mockApi(page)
  await page.route(
    (u) => u.pathname === '/api/tasks' || u.pathname.startsWith('/api/tasks/'),
    (r) => {
      const p = new URL(r.request().url()).pathname
      return r.fulfill({ json: p === '/api/tasks' ? TASKS : detail(p.split('/').pop()!) })
    },
  )
})

const group = (page: Page) => page.getByRole('group', { name: '정렬' })
const sortBtn = (page: Page, name: string) => group(page).getByRole('button', { name: new RegExp(`^${name}`) })
/** 첫 장들의 제목 (화면이 바뀔 때까지 기다린다) */
const expectFirst = (page: Page, titles: string[]) =>
  expect
    .poll(() => page.locator('main ul > li h3').evaluateAll((els, n) => els.slice(0, n).map((e) => e.textContent!.trim()), titles.length))
    .toEqual(titles)
const loaded = async (page: Page) => {
  await page.goto('/tasks')
  await expect(page.locator('main ul > li').first()).toBeVisible()
  await expect(page.getByRole('region', { name: '추천 과제' })).toBeVisible()
}

test('정렬 버튼 세 개, 기본은 티어순 오름차순(쉬운 티어부터, 배치 중은 맨 뒤)', async ({ page }) => {
  await loaded(page)
  await expect(group(page).getByRole('button')).toHaveText(['티어순', '인기순', '평점순'])
  await expect(sortBtn(page, '티어순')).toHaveAttribute('aria-pressed', 'true')
  await expect(sortBtn(page, '티어순')).toHaveAccessibleName('티어순, 오름차순')
  await expect(sortBtn(page, '인기순')).toHaveAttribute('aria-pressed', 'false')
  await expect(sortBtn(page, '평점순')).toHaveAttribute('aria-pressed', 'false')
  await expectFirst(page, ['나 과제', '가 과제', '다 과제'])
  await expect(page.getByTestId('sort-arrow')).toHaveCount(1)
  await expect(page.getByTestId('sort-arrow')).toHaveAttribute('data-dir', 'asc')
})

test('같은 버튼을 다시 누르면 방향이 바뀌고, 다른 버튼은 기본 방향으로 켜진다', async ({ page }) => {
  await loaded(page)
  await sortBtn(page, '티어순').click()
  await expect(sortBtn(page, '티어순')).toHaveAccessibleName('티어순, 내림차순')
  await expect(page.getByTestId('sort-arrow')).toHaveAttribute('data-dir', 'desc')
  await expectFirst(page, ['다 과제', '가 과제', '나 과제'])
  await expect(group(page).getByRole('status')).toHaveText('티어순 내림차순')

  await sortBtn(page, '인기순').click()
  await expect(sortBtn(page, '인기순')).toHaveAccessibleName('인기순, 내림차순')
  await expect(sortBtn(page, '티어순')).toHaveAttribute('aria-pressed', 'false')
  await expectFirst(page, ['나 과제', '다 과제', '가 과제'])
  await sortBtn(page, '인기순').click()
  await expect(sortBtn(page, '인기순')).toHaveAccessibleName('인기순, 오름차순')
  await expectFirst(page, ['가 과제', '다 과제', '나 과제'])

  await sortBtn(page, '평점순').click()
  await expect(sortBtn(page, '평점순')).toHaveAccessibleName('평점순, 내림차순')
  await expectFirst(page, ['나 과제', '가 과제', '다 과제'])
  await sortBtn(page, '평점순').click()
  await expectFirst(page, ['다 과제', '가 과제', '나 과제'])

  // 티어순으로 돌아오면 그 정렬의 기본 방향(오름차순)
  await sortBtn(page, '티어순').click()
  await expect(sortBtn(page, '티어순')).toHaveAccessibleName('티어순, 오름차순')
})

test('직군, 정렬, 방향이 주소에 담겨 새로고침과 뒤로 가기에서 유지된다', async ({ page }) => {
  await loaded(page)
  await sortBtn(page, '평점순').click()
  await expect(page).toHaveURL(/track=dev&sort=rating&dir=desc/)
  await page.getByRole('tab', { name: /^비개발/ }).click()
  await expect(page).toHaveURL(/track=biz&sort=rating&dir=desc/)
  await sortBtn(page, '평점순').click()
  await expect(page).toHaveURL(/track=biz&sort=rating&dir=asc/)
  await expectFirst(page, ['마 기획', '바 기획'])

  await page.reload()
  await expect(page.getByRole('tab', { name: /^비개발/ })).toHaveAttribute('aria-selected', 'true')
  await expect(sortBtn(page, '평점순')).toHaveAccessibleName('평점순, 오름차순')

  await page.goBack()
  await expect(page).toHaveURL(/track=biz&sort=rating&dir=desc/)
  await expect(sortBtn(page, '평점순')).toHaveAccessibleName('평점순, 내림차순')
  await expectFirst(page, ['바 기획', '마 기획'])
})

test('주소에 직군이 없으면 마지막에 고른 직군, 없으면 개발. 전체 탭은 없다', async ({ page }) => {
  await loaded(page)
  await expect(page.getByRole('tab')).toHaveText(['개발26', '비개발2'])
  await expect(page.getByRole('tab', { name: /^개발/ })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('tab', { name: /^비개발/ }).click()
  await page.goto('/tasks')
  await expect(page.getByRole('tab', { name: /^비개발/ })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('main ul > li')).toHaveCount(2)
})

test('정렬이나 직군을 바꾸면 1쪽으로 돌아간다', async ({ page }) => {
  await loaded(page)
  const pager = page.getByRole('navigation', { name: '과제 페이지' })
  await pager.getByRole('button', { name: '2쪽' }).click()
  await expect(pager.getByRole('button', { name: '2쪽' })).toHaveAttribute('aria-current', 'page')
  await sortBtn(page, '인기순').click()
  await expect(pager.getByRole('button', { name: '1쪽' })).toHaveAttribute('aria-current', 'page')
  await pager.getByRole('button', { name: '2쪽' }).click()
  await sortBtn(page, '인기순').click()
  await expect(pager.getByRole('button', { name: '1쪽' })).toHaveAttribute('aria-current', 'page')
})

test('정렬 버튼 폭은 켜고 꺼도, 방향이 바뀌어도 그대로고, 옆의 직군 탭과 시간 필터도 움직이지 않는다', async ({ page }) => {
  await loaded(page)
  const targets = [
    group(page),
    ...['티어순', '인기순', '평점순'].map((n) => sortBtn(page, n)),
    page.getByRole('tablist', { name: '직군' }),
    page.getByRole('group', { name: '시간' }),
  ]
  const boxes = () =>
    Promise.all(
      targets.map(async (l) => {
        const b = (await l.boundingBox())!
        return [b.x, b.y, b.width, b.height]
      }),
    )
  await page.waitForTimeout(1200) // 화면이 들어오는 연출이 끝난 뒤의 자리를 잰다
  const before = await boxes()
  await sortBtn(page, '티어순').click()
  await expect(sortBtn(page, '티어순')).toHaveAccessibleName('티어순, 내림차순')
  expect(await boxes()).toEqual(before)
  await sortBtn(page, '인기순').click()
  await expect(sortBtn(page, '인기순')).toHaveAccessibleName('인기순, 내림차순')
  expect(await boxes()).toEqual(before)
  await sortBtn(page, '인기순').click()
  await expect(sortBtn(page, '인기순')).toHaveAccessibleName('인기순, 오름차순')
  expect(await boxes()).toEqual(before)
  // 세 버튼은 폭이 같다
  expect(new Set(before.slice(1, 4).map((b) => b[2])).size).toBe(1)
})

const pill = (page: Page) => group(page).locator('span.bg-brand-gradient')
const pillX = async (page: Page) => (await pill(page).boundingBox())!.x
const btnX = async (page: Page, name: string) => (await sortBtn(page, name).boundingBox())!.x

test('정렬 알약: 다른 버튼으로 바꾸면 이전과 다음 버튼 사이를 지나 미끄러진다', async ({ page }) => {
  // 시스템이 "움직임 줄이기"를 켜 두면 알약이 일부러 바로 자리를 옮긴다. 미끄러짐을 보려면 움직임을 허용으로 고정한다
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  // 느린 CI 러너에서는 클릭 뒤 다시 그리기 한 번이 수백 ms 걸려, 실제 시간으로 프레임을 재면 알약이 이미 끝까지 간 뒤에야 첫 프레임이 온다.
  // 그래서 가짜 시계로 시간을 멈춰 두고 16ms씩만 돌리며 프레임마다 알약 x를 잰다(러너 속도와 상관없다)
  await page.clock.install()
  await loaded(page)
  await page.waitForTimeout(1200)
  const from = await btnX(page, '티어순')
  const to = await btnX(page, '평점순')
  expect(Math.abs((await pillX(page)) - from)).toBeLessThan(1)
  await page.clock.pauseAt(new Date(Date.now() + 60_000))
  await page.evaluate((name) => {
    const btn = [...document.querySelectorAll('[role=group][aria-label=정렬] button')].find((b) =>
      b.textContent!.startsWith(name),
    ) as HTMLElement
    btn.click()
  }, '평점순')
  const xs: number[] = []
  for (let i = 0; i < 45; i++) {
    await page.clock.runFor(16)
    // 선택이 바뀌면 알약 요소가 새로 생기므로 매 프레임 다시 찾는다
    xs.push(
      await page.evaluate(() => document.querySelector('[role=group][aria-label=정렬] span.bg-brand-gradient')!.getBoundingClientRect().x),
    )
  }
  await page.clock.resume()
  expect(
    xs.some((x) => x > from + 8 && x < to - 8),
    `중간 위치가 있어야 한다: ${xs.slice(0, 12).join(',')}`,
  ).toBe(true)
  await expect.poll(async () => Math.abs((await pillX(page)) - to)).toBeLessThan(1)
})

test('정렬 알약: 같은 버튼을 다시 눌러 방향만 바뀌면 알약은 제자리, 화살표만 바뀐다', async ({ page }) => {
  await loaded(page)
  await page.waitForTimeout(1200)
  const before = await pillX(page)
  const xs: number[] = []
  await sortBtn(page, '티어순').click()
  for (let i = 0; i < 10; i++) {
    xs.push(await pillX(page))
    await page.waitForTimeout(30)
  }
  expect(xs.every((x) => x === before)).toBe(true)
  await expect(page.getByTestId('sort-arrow')).toHaveAttribute('data-dir', 'desc')
})

test('정렬 알약: 페이지를 넘기거나 직군 탭을 바꿔도 버튼 위치와 같다', async ({ page }) => {
  await loaded(page)
  await sortBtn(page, '인기순').click()
  await page.waitForTimeout(800)
  const pager = page.getByRole('navigation', { name: '과제 페이지' })
  await pager.getByRole('button', { name: '2쪽' }).click()
  await expect(pager.getByRole('button', { name: '2쪽' })).toHaveAttribute('aria-current', 'page')
  expect(Math.abs((await pillX(page)) - (await btnX(page, '인기순')))).toBeLessThan(1)
  await page.getByRole('tab', { name: /^비개발/ }).click()
  await expect(page.getByRole('tab', { name: /^비개발/ })).toHaveAttribute('aria-selected', 'true')
  expect(Math.abs((await pillX(page)) - (await btnX(page, '인기순')))).toBeLessThan(1)
})

test('배치: 넓은 화면은 왼쪽에 직군 탭, 시간, 정렬 순서로 붙고 검색은 오른쪽 끝, 좁은 화면은 검색이 맨 위, 가로로 넘치지 않는다', async ({
  page,
}) => {
  const tabs = page.getByRole('tablist', { name: '직군' })
  const time = page.getByRole('group', { name: '시간' })
  const search = page.getByRole('searchbox', { name: '과제 검색' })
  for (const width of [1280, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await loaded(page)
    const g = (await group(page).boundingBox())!
    const t = (await tabs.boundingBox())!
    const tm = (await time.boundingBox())!
    const s = (await search.boundingBox())!
    expect(Math.abs(g.y - t.y), `${width}px 정렬과 탭이 같은 줄`).toBeLessThan(40)
    expect(tm.x, `${width}px 시간은 탭 오른쪽`).toBeGreaterThan(t.x + t.width)
    expect(g.x, `${width}px 정렬은 시간 오른쪽`).toBeGreaterThan(tm.x + tm.width)
    expect(s.x, `${width}px 검색은 조건 묶음 오른쪽`).toBeGreaterThan(g.x + g.width)
    expect(s.x + s.width, `${width}px 검색은 오른쪽 끝`).toBeGreaterThan(width - 80)
  }

  // 중간 폭: 검색은 오른쪽 위에 남고 조건 묶음만 줄바꿈된다. 가로로 넘치지 않는다
  await page.setViewportSize({ width: 800, height: 900 })
  await loaded(page)
  const mid = (await search.boundingBox())!
  expect(mid.x + mid.width).toBeGreaterThan(800 - 80)
  expect((await tabs.boundingBox())!.y).toBeLessThan(mid.y + 60)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await page.setViewportSize({ width: 375, height: 800 })
  await loaded(page)
  const top = (await search.boundingBox())!
  const tab375 = (await tabs.boundingBox())!
  expect(top.y + top.height).toBeLessThanOrEqual(tab375.y)
  expect(top.width).toBeGreaterThan(375 - 48)
  const small = (await group(page).boundingBox())!
  expect(small.x).toBeGreaterThanOrEqual(0)
  expect(small.x + small.width).toBeLessThanOrEqual(375)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  expect((await sortBtn(page, '평점순').boundingBox())!.width).toBeGreaterThan(60)
  await sortBtn(page, '평점순').click()
  await expect(sortBtn(page, '평점순')).toHaveAttribute('aria-pressed', 'true')
})
