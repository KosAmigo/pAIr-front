// 자가진단 과제 카드: 카드 전체가 도전 링크, 건의 버튼은 따로, 풀던 응시가 있으면 선택 창, 과제 티어 보석
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './mock'

const TASKS = [
  { id: 'T1', type: 'dev', title: '로그 파서', minutes: 20, status: 'OPEN' },
  { id: 'T2', type: 'dev', title: '신규 기능 구현', minutes: 40, status: 'OPEN', tier: 'GOLD', ratedCount: 12 },
]
const RESUME = [{ id: 'a-77', taskId: 'T2', status: 'SOLVING', startedAt: '2026-12-01T00:00:00Z', empty: false }]

async function setup(page: Page, attempts: unknown[] = []) {
  await page.setViewportSize({ width: 1280, height: 900 })
  await mockApi(page)
  const starts: string[] = []
  await page.route(
    (u) => u.pathname === '/api/credits',
    (r) => r.fulfill({ json: { balance: 100 } }),
  )
  await page.route(
    (u) => u.pathname === '/api/attempts',
    (r) => {
      if (r.request().method() !== 'POST') return r.fulfill({ json: attempts })
      starts.push(r.request().postDataJSON().taskId)
      return r.fulfill({ json: { attemptId: 'a-new' } })
    },
  )
  await page.route(
    (u) => u.pathname === '/api/tasks' || u.pathname.startsWith('/api/tasks/'),
    (r) => {
      const p = new URL(r.request().url()).pathname
      if (p === '/api/tasks') return r.fulfill({ json: TASKS })
      const t = TASKS.find((x) => p.endsWith(x.id))
      return r.fulfill({
        json: { ...t, description: ['설명'], requirements: [], notes: [], followUps: [], openFile: 'Main.java', editableFile: null },
      })
    },
  )
  await page.route(
    (u) => u.pathname === '/api/task-issues',
    (r) => r.fulfill({ json: { id: 1 } }),
  )
  return { starts }
}

const card = (page: Page, title: string) => page.getByRole('link', { name: new RegExp(`^${title},`) })

test('카드 아무 데나 누르면 도전하고, 도전 버튼과 직군 글자는 없다', async ({ page }) => {
  const { starts } = await setup(page)
  await page.goto('/tasks')
  const link = card(page, '로그 파서')
  await expect(link).toHaveAccessibleName('로그 파서, 개발, 20분, 티어 배치 중')
  const li = page.locator('main ul > li', { hasText: '로그 파서' })
  await expect(li.getByRole('link', { name: '도전', exact: true })).toHaveCount(0)
  await expect(li).not.toContainText('개발')
  await expect(li).toContainText('20분')
  await expect(page.getByRole('region', { name: '추천 과제' })).not.toContainText('│')
  // 카드 오른쪽 아래 빈 곳을 눌러도 시작
  await link.click({ position: { x: 150, y: 100 } })
  await expect(page).toHaveURL(/\/exam\/a-new$/)
  expect(starts).toEqual(['T1'])
})

test('건의 버튼은 건의만 하고, 카드 다음 탭 순서로 따로 잡힌다', async ({ page }) => {
  const { starts } = await setup(page)
  await page.goto('/tasks')
  const link = card(page, '로그 파서')
  await link.focus()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: '로그 파서 문제 건의하기' })).toBeFocused()
  await page.getByRole('button', { name: '로그 파서 문제 건의하기' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page).toHaveURL(/\/tasks$/)
  expect(starts).toEqual([])
})

test('풀던 응시가 있으면 선택 창: 이어서 풀기가 기본, 처음부터 새로는 새 응시', async ({ page }) => {
  const { starts } = await setup(page, RESUME)
  await page.goto('/tasks')
  await card(page, '신규 기능 구현').click()
  const dialog = page.getByRole('dialog', { name: '풀던 응시가 있어요' })
  await expect(dialog.getByRole('button', { name: '이어서 풀기' })).toBeFocused()
  await expect(page.getByRole('link', { name: '이어서 풀기' })).toHaveCount(0)
  await dialog.getByRole('button', { name: '이어서 풀기' }).click()
  await expect(page).toHaveURL(/\/exam\/a-77$/)
  expect(starts).toEqual([])

  await page.goto('/tasks')
  await card(page, '신규 기능 구현').click()
  await page.getByRole('dialog').getByRole('button', { name: '처음부터 새로' }).click()
  await expect(page).toHaveURL(/\/exam\/a-new$/)
  expect(starts).toEqual(['T2'])
})

test('풀던 응시가 없으면 창 없이 바로 시작', async ({ page }) => {
  const { starts } = await setup(page, RESUME)
  await page.goto('/tasks')
  await card(page, '로그 파서').click()
  await expect(page).toHaveURL(/\/exam\/a-new$/)
  expect(starts).toEqual(['T1'])
})

test('과제 티어: 없으면 배치 중, 있으면 그 티어 수준', async ({ page }) => {
  await setup(page)
  await page.goto('/tasks')
  const tiers = page.locator('main ul').getByTestId('task-tier')
  // 티어순 오름차순이 기본이고, 배치 중인 과제는 맨 뒤
  await expect(tiers.nth(0)).toHaveAttribute('title', '골드 수준 과제: 다른 과제와 견줘 정한 난이도 티어')
  await expect(tiers.nth(0)).toHaveText('골드')
  await expect(tiers.nth(1)).toHaveAttribute('title', '배치 중: 첫 응시 5회부터 티어가 정해져요')
  await expect(tiers.nth(1)).toHaveText('배치 중')
  await expect(card(page, '신규 기능 구현')).toHaveAccessibleName('신규 기능 구현, 개발, 40분, 골드 수준 과제')
})

test('카드 조각 위치: 직군 아이콘은 제목 왼쪽, 시간은 역량 줄 오른쪽 끝, 티어는 아랫줄 왼쪽, 건의는 아랫줄 오른쪽, 높이는 같다', async ({
  page,
}) => {
  await setup(page)
  await page.goto('/tasks')
  const lis = page.locator('main ul > li')
  await expect(lis).toHaveCount(2)
  const rect = async (l: ReturnType<Page['locator']>) => (await l.boundingBox())!
  for (let i = 0; i < 2; i += 1) {
    const li = lis.nth(i)
    const titleRow = await rect(li.getByTestId('card-title-row'))
    const tile = await rect(li.getByTestId('card-track-tile'))
    const heading = await rect(li.getByRole('heading', { level: 3 }))
    const skillsRow = await rect(li.getByTestId('card-skills-row'))
    const bottom = await rect(li.getByTestId('card-bottom'))
    const time = await rect(li.getByText(/^\d+분$/))
    const tier = await rect(li.getByTestId('task-tier'))
    const report = await rect(li.getByRole('button', { name: /문제 건의하기/ }))
    // 직군 아이콘은 제목 왼쪽, 제목 첫 줄 위쪽에 맞춘다
    expect(tile.x + tile.width).toBeLessThanOrEqual(heading.x + 1)
    expect(Math.abs(tile.y - heading.y)).toBeLessThanOrEqual(1)
    expect(tile.y + tile.height).toBeLessThanOrEqual(titleRow.y + titleRow.height + 1)
    // 시간은 역량 줄 오른쪽 끝, 한 줄
    expect(time.x).toBeGreaterThan(skillsRow.x + skillsRow.width / 2)
    expect(skillsRow.x + skillsRow.width - (time.x + time.width)).toBeLessThanOrEqual(1)
    expect(time.y).toBeGreaterThanOrEqual(titleRow.y + titleRow.height)
    expect(time.y + time.height).toBeLessThanOrEqual(skillsRow.y + skillsRow.height + 1)
    expect(tier.x).toBeLessThan(bottom.x + bottom.width / 2)
    expect(tier.y).toBeGreaterThanOrEqual(bottom.y - 1)
    expect(report.x).toBeGreaterThan(bottom.x + bottom.width / 2)
    expect(tier.y).toBeGreaterThan(skillsRow.y + skillsRow.height)
  }
  // 시간 색은 모두 같다, 시간 오른쪽 끝 위치도 카드 안에서 같다
  const colors = await lis.evaluateAll((els) =>
    els.map((e) => getComputedStyle(e.querySelector('[data-testid=card-skills-row] > span:last-child')!).color),
  )
  expect(new Set(colors).size).toBe(1)
  expect((await rect(lis.nth(0))).height).toBeCloseTo((await rect(lis.nth(1))).height, 0)
})

test('아랫줄 칸 고정: 티어 이름 길이와 숫자 자리수가 달라도 평균과 응시자 수 시작 위치가 카드마다 같다', async ({ page }) => {
  await setup(page)
  const mk = (id: string, tier: string | undefined, averageScore: number | null, people: number) => ({
    id,
    type: 'dev',
    title: `칸 ${id}`,
    minutes: 20,
    status: 'OPEN',
    tier,
    ratedCount: tier ? 12 : undefined,
    averageScore,
    people,
  })
  const tasks = [
    mk('C1', undefined, 9, 3),
    mk('C2', 'GOLD', 100, 120),
    mk('C3', 'DIAMOND', 55.4, 1234),
    mk('C4', 'MASTER', 72, 45),
    mk('C5', 'BRONZE', null, 0),
  ]
  await page.route(
    (u) => u.pathname === '/api/tasks' || u.pathname.startsWith('/api/tasks/'),
    (r) => {
      const p = new URL(r.request().url()).pathname
      if (p === '/api/tasks') return r.fulfill({ json: tasks })
      const t = tasks.find((x) => p.endsWith(x.id))
      return r.fulfill({
        json: { ...t, description: ['설명'], requirements: [], notes: [], followUps: [], openFile: 'Main.java', editableFile: null },
      })
    },
  )
  for (const width of [1280, 1440, 1024, 390]) {
    await page.setViewportSize({ width, height: 900 })
    // 인기순 내림차순: 응시자가 없는 과제(C5)가 맨 뒤
    await page.goto('/tasks?sort=popular')
    const lis = page.locator('main ul > li')
    await expect(lis).toHaveCount(5)
    const left = async (i: number, text: RegExp) => {
      const li = lis.nth(i)
      const box = (await li.getByText(text).first().boundingBox())!
      return box.x - (await li.boundingBox())!.x
    }
    const avg = await Promise.all([0, 1, 2, 3].map((i) => left(i, /^평균/)))
    const ppl = await Promise.all([0, 1, 2, 3].map((i) => left(i, /명$/)))
    // 없는 칸 문구("아직 응시자 없음")도 평균 칸에서 시작
    const none = await left(4, /아직 응시자 없음/)
    for (const x of [...avg, none]) expect(Math.abs(x - avg[0])).toBeLessThanOrEqual(0.5)
    for (const x of ppl) expect(Math.abs(x - ppl[0])).toBeLessThanOrEqual(0.5)
    // 카드 아랫줄이 넘치지 않는다
    for (let i = 0; i < 5; i += 1) {
      const li = lis.nth(i)
      const cardBox = (await li.boundingBox())!
      const bottom = (await li.getByTestId('card-bottom').boundingBox())!
      const report = (await li.getByRole('button', { name: /문제 건의하기/ }).boundingBox())!
      expect(report.x + report.width).toBeLessThanOrEqual(cardBox.x + cardBox.width + 1)
      // 응시자 수 글자가 잘리지 않는다(건의 버튼의 -mr-1 때문에 격자 전체 scrollWidth 는 보지 않는다)
      const clipped = await li.getByText(/명$/).evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth).length)
      expect(clipped).toBe(0)
      expect(bottom.x).toBeGreaterThanOrEqual(cardBox.x)
    }
  }
})

test('별점 칸 고정: 별점 0개, 1~2개, 3개 이상이어도 별점 칸, 건의 버튼, 응시자 수 칸 위치와 폭이 같고 120명이 잘리지 않는다', async ({
  page,
}) => {
  await setup(page)
  const mk = (id: string, averageStars: number | null, starCount: number, status = 'OPEN') => ({
    id,
    type: 'dev',
    title: `별 ${id}`,
    minutes: 20,
    status,
    tier: 'DIAMOND',
    ratedCount: 12,
    averageScore: 100,
    people: 120,
    averageStars,
    starCount,
  })
  const tasks = [mk('S0', null, 0), mk('S1', null, 2), mk('S3', 4.3, 12), mk('S4', 4.3, 12, 'CLOSED')]
  await page.route(
    (u) => u.pathname === '/api/tasks' || u.pathname.startsWith('/api/tasks/'),
    (r) => {
      const p = new URL(r.request().url()).pathname
      if (p === '/api/tasks') return r.fulfill({ json: tasks })
      const t = tasks.find((x) => p.endsWith(x.id))
      return r.fulfill({
        json: { ...t, description: ['설명'], requirements: [], notes: [], followUps: [], openFile: 'Main.java', editableFile: null },
      })
    },
  )
  test.setTimeout(60_000)
  for (const width of [1280, 1024, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/tasks')
    const lis = page.locator('main ul > li')
    await expect(lis.first()).toBeVisible()
    const n = await lis.count()
    expect(n).toBe(4)
    const rows = []
    for (let i = 0; i < n; i += 1) {
      const li = lis.nth(i)
      const li0 = (await li.boundingBox())!
      const slot = (await li.getByTestId('card-star-slot').boundingBox())!
      const report = (await li.getByRole('button', { name: /문제 건의하기/ }).boundingBox())!
      // 응시자 수 칸(남는 폭) 안에 120명이 잘리지 않고 다 들어간다
      const people = li.getByText(/^120명$/)
      const cell = (await people.boundingBox())!
      expect(await people.evaluate((e) => e.scrollWidth > e.clientWidth), `너비 ${width}`).toBe(false)
      rows.push({ slot: slot.x - li0.x, slotW: slot.width, report: report.x - li0.x, cell: cell.x - li0.x, cellW: cell.width })
    }
    for (const r of rows) {
      expect(Math.abs(r.slot - rows[0].slot)).toBeLessThanOrEqual(0.5)
      expect(r.slotW).toBeCloseTo(36, 0)
      expect(Math.abs(r.report - rows[0].report)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(r.cell - rows[0].cell)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(r.cellW - rows[0].cellW)).toBeLessThanOrEqual(0.5)
    }
  }
  // 세 상태 모양: 없음은 빈 칸, 1~2개는 숫자 없는 별 아이콘(툴팁), 3개 이상은 별과 평균
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/tasks')
  const lis = page.locator('main ul > li')
  await expect(lis.nth(0).getByTestId('card-star-slot')).toBeEmpty()
  const few = lis.nth(1).getByRole('button', { name: '별 S1 별점 모으는 중, 자세히 보기' })
  await expect(few).toHaveAttribute('title', '별점 모으는 중')
  await expect(few).toHaveText('')
  await expect(lis.nth(2).getByRole('button', { name: /평균 별점 4.3점/ })).toHaveText('4.3')
})

test('카드 높이: 160px 이하, 제목 한 줄과 두 줄 카드 높이가 같다', async ({ page }) => {
  await setup(page)
  const long = '아주 긴 제목의 과제입니다 로그 파일을 읽어서 오류 유형별로 집계하고 시간대별 추이를 요약하는 도구를 만드세요'
  await page.route(
    (u) => u.pathname === '/api/tasks',
    (r) => r.fulfill({ json: [...TASKS, { id: 'T3', type: 'dev', title: long, minutes: 30, status: 'OPEN' }] }),
  )
  await page.route(
    (u) => u.pathname === '/api/tasks/T3',
    (r) =>
      r.fulfill({
        json: {
          ...TASKS[0],
          id: 'T3',
          title: long,
          description: ['설명'],
          requirements: [],
          notes: [],
          followUps: [],
          openFile: 'Main.java',
          editableFile: null,
        },
      }),
  )
  await page.goto('/tasks')
  const lis = page.locator('main ul > li')
  await expect(lis).toHaveCount(3)
  const heights = await lis.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))
  const lines = await lis.evaluateAll((els) => els.map((e) => e.querySelector('h3 span')!.getBoundingClientRect().height))
  expect(lines[2]).toBeGreaterThan(lines[0] * 1.5)
  for (const h of heights) {
    expect(h).toBeLessThanOrEqual(160)
    expect(h).toBeCloseTo(heights[0], 0)
  }
})

test('제목 첫 줄은 오른쪽 끝까지 채우고, 다음 단어가 안 들어갈 때만 줄바꿈한다', async ({ page }) => {
  await setup(page)
  const long = '아주 긴 제목의 과제입니다 로그 파일을 읽어서 오류 유형별로 집계하고 시간대별 추이를 요약하는 도구를 만드세요'
  await page.route(
    (u) => u.pathname === '/api/tasks',
    (r) => r.fulfill({ json: [...TASKS, { id: 'T3', type: 'dev', title: long, minutes: 30, status: 'OPEN' }] }),
  )
  await page.route(
    (u) => u.pathname === '/api/tasks/T3',
    (r) =>
      r.fulfill({
        json: {
          ...TASKS[0],
          id: 'T3',
          title: long,
          description: ['설명'],
          requirements: [],
          notes: [],
          followUps: [],
          openFile: 'Main.java',
          editableFile: null,
        },
      }),
  )
  await page.goto('/tasks')
  await expect(page.locator('main ul > li')).toHaveCount(3)
  const span = page.locator('main ul > li h3 span').nth(2)
  await expect(span).toBeVisible()
  const gap = await span.evaluate((el) => {
    const h = el.closest('h3')!.getBoundingClientRect()
    const range = document.createRange()
    range.selectNodeContents(el)
    const rects = [...range.getClientRects()]
    const firstLineTop = Math.min(...rects.map((r) => r.top))
    const firstLineRight = Math.max(...rects.filter((r) => Math.abs(r.top - firstLineTop) < 2).map((r) => r.right))
    return { room: h.right - firstLineRight, lines: new Set(rects.map((r) => Math.round(r.top))).size }
  })
  expect(gap.lines).toBeGreaterThan(1)
  // 남는 폭이 한 단어(글자 두세 개)보다 작다: balance로 일찍 끊지 않는다
  expect(gap.room).toBeLessThanOrEqual(48)
})

test('쪽을 넘겨도 직군 탭의 선택 알약은 제자리에 있고, 애니메이션으로 날아오지 않는다', async ({ page }) => {
  await setup(page)
  const many = Array.from({ length: 25 }, (_, i) => ({ id: `M${i}`, type: 'dev', title: `과제 ${i}`, minutes: 40, status: 'OPEN' }))
  await page.route(
    (u) => u.pathname === '/api/tasks',
    (r) => r.fulfill({ json: many }),
  )
  await page.route(
    (u) => u.pathname.startsWith('/api/tasks/M'),
    (r) =>
      r.fulfill({
        json: { ...many[0], description: ['설명'], requirements: [], notes: [], followUps: [], openFile: 'Main.java', editableFile: null },
      }),
  )
  await page.goto('/tasks')
  await expect(page.locator('main ul > li')).toHaveCount(20)
  const tab = page.getByRole('tab', { selected: true })
  await page.getByRole('navigation', { name: '과제 페이지' }).scrollIntoViewIfNeeded()
  // 쪽을 넘긴 뒤 0.8초 동안 매 프레임 알약과 선택 탭의 위치 차이를 모은다
  const drift = tab.evaluate(
    (el) =>
      new Promise<number>((resolve) => {
        const pill = el.querySelector('span.bg-brand-gradient')!
        let worst = 0
        const end = performance.now() + 800
        const tick = () => {
          const a = pill.getBoundingClientRect()
          const b = el.getBoundingClientRect()
          worst = Math.max(worst, Math.abs(a.top - b.top), Math.abs(a.left - b.left))
          if (performance.now() < end) requestAnimationFrame(tick)
          else resolve(worst)
        }
        tick()
      }),
  )
  await page.getByRole('navigation', { name: '과제 페이지' }).getByRole('button', { name: '2쪽' }).click()
  expect(await drift).toBeLessThan(1)
})
