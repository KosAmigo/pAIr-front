// 만드는 중인 과제 페이지(/console/tasks/generating): 버튼 배지 → 목록 → 작업 고르기(주소 유지) → 상세(단계·만들어진 내용·검사 결과) → 대기 취소.
// 그리고 과제 만들기 화면에 진행 목록이 없는지, 탭이 가운데인지, 작업이 끝나면 과제 목록에 새로고침 없이 나타나는지.
import { expect, test } from '@playwright/test'
import { STATS } from '../src/data/stats'
import { contentFor, mockApi } from './mock'

const at = (n: number) => new Date(2026, 10, 27, 9, n).toISOString()
const job = (o: Record<string, unknown>) => ({
  batchId: 'b1',
  status: 'QUEUED',
  step: null,
  taskCode: null,
  passed: null,
  checks: [],
  error: null,
  mode: 'NOW',
  deadlineAt: null,
  queuePosition: null,
  track: 'DEV',
  minutes: 40,
  ...o,
})
/** 진행 1, 대기 1, 완료 1 */
const JOBS = [
  job({ jobId: 'a1', status: 'RUNNING', step: '설계도 작성 중', topic: '진행 주제', createdAt: at(1) }),
  job({ jobId: 'a2', status: 'QUEUED', queuePosition: 1, topic: '대기 주제', createdAt: at(2) }),
  job({
    jobId: 'a3',
    status: 'DONE',
    step: '완료',
    taskCode: 'N7',
    passed: true,
    topic: '완료 주제',
    createdAt: at(3),
    checks: [
      { name: '컴파일', ok: true, detail: '' },
      { name: '분량 대비 시간', ok: false, level: 'warn', detail: '분량이 적어요' },
    ],
  }),
]

test.describe('만드는 중인 과제', () => {
  test('버튼 배지는 대기+진행 개수, 목록 → 작업 고르기 → 상세, 주소에 남는다', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs(JOBS)
    await page.goto('/console/tasks')
    const link = page.getByRole('link', { name: /만드는 중인 과제/ })
    await expect(link.getByTestId('gen-badge')).toHaveText('2')
    await link.click()
    await expect(page).toHaveURL(/\/console\/tasks\/generating$/)
    await expect(page.getByRole('heading', { name: '만드는 중인 과제', level: 1 })).toBeVisible()
    await expect(page.getByText('왼쪽에서 작업을 고르면')).toBeVisible()

    // 진행 작업을 고르면 주소에 ?job= 이 남고, 새로고침해도 유지된다
    await page.getByRole('button', { name: '진행 주제 자세히 보기' }).click()
    await expect(page).toHaveURL(/\?job=a1/)
    const detail = page.getByRole('region', { name: '작업 상세' })
    await expect(detail.getByRole('heading', { name: '진행 주제' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('region', { name: '작업 상세' }).getByRole('heading', { name: '진행 주제' })).toBeVisible()
  })

  // 위 흐름과 한 테스트로 묶으면 개발 서버의 전체 로드(goto + reload)가 30초 안에 겹쳐, 부하가 큰 날 reload 에서 시간이 넘었다
  test('진행 작업 상세: 만들 때 정한 내용·단계·만들어진 내용·탭', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs(JOBS)
    await page.goto('/console/tasks/generating?job=a1')
    const detail = page.getByRole('region', { name: '작업 상세' })
    await expect(detail.getByRole('heading', { name: '진행 주제' })).toBeVisible()

    // 폼 정보 + 진행 단계(설계도 작성 중은 '생성 중' 단계, 세부 글은 그대로)
    await expect(detail.getByRole('list', { name: '만들 때 정한 내용' })).toContainText('자가진단')
    await expect(detail.getByText('함정: 진행 주제')).toBeVisible()
    await expect(detail.getByText('JOB', { exact: true })).toHaveCount(0)
    // 칩 색이 목록과 같다(기본 회색 클래스에 덮이지 않는다): 40분 주황, 즉시 노랑
    const bg = (name: RegExp) =>
      detail
        .getByRole('list', { name: '만들 때 정한 내용' })
        .getByRole('listitem')
        .filter({ hasText: name })
        .evaluate((e) => getComputedStyle(e).backgroundColor)
    expect(await bg(/^40분$/)).toBe('rgb(255, 237, 213)')
    expect(await bg(/^즉시$/)).toBe('rgb(254, 249, 195)')
    await expect(detail.getByTestId('gen-detail')).toHaveText('설계도 작성 중')
    await expect(detail.locator('ol li').filter({ hasText: '생성' })).toContainText('진행 중')

    // 만들어진 내용: 설계도는 나와 있고(결함은 검수용), 나머지는 '아직 만들지 않았어요'
    await expect(detail.getByText('쿠폰 중복 할인').first()).toBeVisible()
    await expect(detail.getByText('중복 적용 · CouponService.apply')).toBeVisible()
    await expect(detail.getByText('검수용').first()).toBeVisible()
    // 역량은 key 가 아니라 한글 이름으로. 어떤 역량이 몇 개 뽑히든 목 데이터의 key 에서 이름을 찾아 비교한다
    const comps = (contentFor({}).blueprint.competencies as string[]).map((k) => STATS.find((s) => s.key === k)?.name ?? k)
    for (const name of comps) await expect(detail.getByText(name, { exact: true })).toBeVisible()
    await expect(detail.getByText(/\b(usage|control|decomposition|delegation|delivery|potential)\b/)).toHaveCount(0)
    // 나머지 단계는 탭으로 나뉘고, 아직 안 나온 탭은 '아직 만들지 않았어요'
    await expect(detail.getByRole('tab')).toHaveText([/설계도/, /글/, /시작 코드/, /정답/, /관련 자료/, /자동 확인/])
    for (const name of ['글', '시작 코드', '정답', '관련 자료']) {
      await detail.getByRole('tab', { name: new RegExp(`^${name}`) }).click()
      await expect(detail.getByRole('tabpanel').getByText('아직 만들지 않았어요')).toBeVisible()
    }
    await expect(detail.getByRole('link', { name: '검수하기' })).toHaveCount(0)
  })

  test('끝난 작업: 모든 내용·검사 결과·검수하기·미리보기 링크', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs(JOBS)
    await page.goto('/console/tasks/generating?job=a3')
    const detail = page.getByRole('region', { name: '작업 상세' })
    await expect(detail.getByText('아직 만들지 않았어요')).toHaveCount(0)
    // 정답 탭에서 숨은 테스트를 본다
    await detail.getByRole('tab', { name: /^정답/ }).click()
    await expect(page).toHaveURL(/tab=answer/)
    await expect(detail.getByText('CouponServiceTest.java — stacksOnce, noNegative')).toBeVisible()
    await expect(detail.getByText('오답 2개 · 다른 풀이 1개')).toBeVisible()
    // 실패가 없으면 설계도 탭이 먼저(주소에 tab 이 없을 때), 자동 확인은 탭으로
    await detail.getByRole('tab', { name: /자동 확인/ }).click()
    await expect(detail.getByRole('list', { name: '자동 확인 결과' })).toContainText('분량 대비 시간')
    await expect(detail.getByRole('link', { name: /검수하기/ })).toHaveAttribute('href', '/console/tasks/N7')
    await expect(detail.getByRole('link', { name: /미리보기/ })).toHaveAttribute('href', '/console/tasks/N7/preview')
  })

  test('상세 머리: 상태가 바뀌어도 높이가 같고, 검사 실패가 있으면 자동 확인 탭이 먼저 열린다', async ({ page }) => {
    test.slow() // 상세 화면을 5번 열어서 기본 30초로는 느린 날 모자란다
    const api = await mockApi(page)
    api.seedJobs([
      ...JOBS,
      job({
        jobId: 'a4',
        status: 'DONE',
        step: '완료',
        taskCode: 'N8',
        passed: false,
        topic: '실패 검사 주제',
        createdAt: at(4),
        checks: [
          { name: '컴파일', ok: false, detail: '컴파일 오류' },
          { name: '분량', ok: true, detail: '' },
        ],
      }),
      job({ jobId: 'a5', status: 'FAILED', error: '만들지 못했어요', topic: '실패 주제', createdAt: at(5) }),
    ])
    const heights: number[] = []
    for (const id of ['a1', 'a2', 'a3', 'a4', 'a5']) {
      await page.goto(`/console/tasks/generating?job=${id}`)
      const head = page.getByRole('region', { name: '작업 상세' }).locator('header')
      await expect(head).toBeVisible()
      await expect(head.getByRole('heading')).toBeVisible()
      await page.waitForTimeout(400)
      heights.push(Math.round((await head.boundingBox())!.height))
    }
    expect(Math.max(...heights) - Math.min(...heights), `높이 ${heights.join(',')}`).toBeLessThanOrEqual(4)
    await page.goto('/console/tasks/generating?job=a4')
    const detail = page.getByRole('region', { name: '작업 상세' })
    await expect(detail.getByRole('tab', { name: /자동 확인/ })).toHaveAttribute('aria-selected', 'true')
    await expect(detail.getByRole('list', { name: '자동 확인 결과' })).toContainText('컴파일 오류')
    await expect(detail.getByRole('link', { name: /검수하기/ })).toBeVisible()
    await detail.getByRole('tab', { name: /설계도/ }).click()
    await expect(detail.getByRole('tab', { name: /설계도/ })).toHaveAttribute('aria-selected', 'true')
  })

  test('끝난 작업 상태 문구: 통과 / 검수 실패(빨강) / 생성 실패', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs([
      job({ jobId: 'p1', status: 'DONE', step: '완료', taskCode: 'N7', passed: true, topic: '통과 주제', createdAt: at(1) }),
      job({
        jobId: 'p2',
        status: 'DONE',
        step: '완료',
        taskCode: 'N8',
        passed: false,
        topic: '검수 실패 주제',
        createdAt: at(2),
        checks: [{ name: '컴파일', ok: false, detail: '컴파일 오류' }],
      }),
      job({ jobId: 'p3', status: 'FAILED', error: '만들지 못했어요', topic: '생성 실패 주제', createdAt: at(3) }),
    ])
    await page.goto('/console/tasks/generating')
    await page.getByTestId('gen-ended-head').click()
    const label = (topic: string) => page.getByTestId('gen-job').filter({ hasText: topic }).getByRole('status')
    await expect(label('통과 주제')).toHaveText('통과')
    await expect(label('검수 실패 주제')).toHaveText('검수 실패')
    // 상태 글은 화면 읽기용(sr-only)으로 바뀌었고, 빨강은 카드 왼쪽 상태 아이콘이 맡는다
    await expect(page.getByTestId('gen-job').filter({ hasText: '검수 실패 주제' }).locator('.text-alert')).not.toHaveCount(0)
    await expect(label('생성 실패 주제')).toHaveText('생성 실패')
    await expect(page.getByText('완료 · 확인 실패')).toHaveCount(0)
  })

  test('탭은 위에 고정되지 않고, 짧은 칸은 한 줄에 3개, NOTES.md는 접혀 있다가 줄바꿈 그대로 펼쳐진다', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs(JOBS)
    await page.goto('/console/tasks/generating?job=a3')
    const detail = page.getByRole('region', { name: '작업 상세' })
    expect(await detail.getByRole('tablist').evaluate((e) => getComputedStyle(e.parentElement!).position)).not.toBe('sticky')
    // 설계도: 제목·분류·역량은 같은 줄(top 이 같다)
    const top = (label: string) =>
      detail
        .getByText(label, { exact: true })
        .first()
        .evaluate((e) => Math.round(e.getBoundingClientRect().top))
    expect(Math.abs((await top('분류')) - (await top('제목')))).toBeLessThanOrEqual(2)
    expect(Math.abs((await top('역량')) - (await top('제목')))).toBeLessThanOrEqual(2)
    // 긴 칸은 한 줄 전체: 상황은 제목보다 아래
    expect(await top('상황')).toBeGreaterThan(await top('제목'))
    await detail.getByRole('tab', { name: /^글/ }).click()
    await expect(detail.getByText('NOTES.md (응시자 자료)')).toBeVisible()
    await expect(detail.getByText('NOTES 요약')).toHaveCount(0)
    const notes = detail.getByTestId('notes-doc')
    await expect(notes).not.toHaveAttribute('open', '')
    await notes.locator('summary').click()
    const pre = notes.locator('pre')
    await expect(pre).toBeVisible()
    expect(await pre.evaluate((e) => (e as HTMLElement).innerText)).toBe('# 안내\n\n- 첫째 줄\n- 둘째 줄')
  })

  test('탭: 처음엔 설계도, 고른 탭은 주소에 남고 새로고침해도 유지, 방향키·Home/End로 이동', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs(JOBS)
    await page.goto('/console/tasks/generating?job=a3')
    const detail = page.getByRole('region', { name: '작업 상세' })
    const tabs = detail.getByRole('tab')
    await expect(tabs.first()).toHaveAttribute('aria-selected', 'true')
    await expect(detail.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'gen-tab-blueprint')
    await tabs.nth(1).click()
    await expect(page).toHaveURL(/job=a3&tab=writing/)
    await page.reload()
    await expect(detail.getByRole('tab', { name: /^글/ })).toHaveAttribute('aria-selected', 'true')
    await detail.getByRole('tab', { name: /^글/ }).focus()
    await page.keyboard.press('ArrowRight')
    await expect(detail.getByRole('tab', { name: /^시작 코드/ })).toBeFocused()
    await expect(detail.getByRole('tab', { name: /^시작 코드/ })).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('End')
    await expect(detail.getByRole('tab', { name: /자동 확인/ })).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowRight') // 끝에서 처음으로
    await expect(tabs.first()).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowLeft')
    await expect(detail.getByRole('tab', { name: /자동 확인/ })).toBeFocused()
    await page.keyboard.press('Home')
    await expect(tabs.first()).toHaveAttribute('aria-selected', 'true')
    // 다른 작업을 고르면 탭은 처음으로 (끝난 작업을 열어 둔 상태라 목록은 '완료됨' 탭이므로 '진행 중' 탭으로 옮긴다)
    await page.getByTestId('gen-active-tab').click()
    await page.getByRole('button', { name: '진행 주제 자세히 보기' }).click()
    await expect(page).not.toHaveURL(/tab=/)
  })

  test('긴 내용을 스크롤하면 탭 줄도 같이 올라간다(위에 고정되지 않는다)', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs(JOBS)
    await page.setViewportSize({ width: 1280, height: 520 })
    await page.goto('/console/tasks/generating?job=a3')
    const list = page.getByRole('region', { name: '작업 상세' }).getByRole('tablist')
    await expect(list).toBeVisible()
    const before = (await list.boundingBox())!.y
    await page.locator('main').evaluate((m) => m.scrollTo(0, 200))
    await page.waitForTimeout(200)
    expect((await list.boundingBox())!.y).toBeLessThan(before - 50)
  })

  test('대기 중인 작업만 취소할 수 있고, 취소하면 상태가 바뀐다', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs(JOBS)
    await page.goto('/console/tasks/generating?job=a2')
    await expect(page.getByRole('region', { name: '작업 상세' })).toContainText('앞 작업이 끝나면 시작해요')
    // 취소 버튼은 대기·진행 중 작업 카드에 하나씩, 상세 머리에 하나, 완료 작업에는 없다
    await expect(page.getByRole('button', { name: /취소/ })).toHaveCount(3)
    await page.getByRole('region', { name: '작업 상세' }).getByRole('button', { name: '취소' }).click()
    await page.getByRole('dialog').getByRole('button', { name: '작업 취소' }).click()
    // 취소된 작업은 '완료됨' 쪽으로 내려가 취소 아이콘·상태로 보인다
    const a2 = page.getByTestId('gen-job').filter({ has: page.getByRole('button', { name: /^대기 주제 자세히 보기/ }) })
    await expect(a2).toHaveAttribute('data-state', 'canceled')
    await expect(a2.locator('[role=status]')).toHaveText('취소됨')
    expect(api.sent.some((r) => r.path === '/api/admin/task-gen/a2/cancel')).toBe(true)
    // 취소한 작업은 열어 둔 채로 목록에 남는다(비우기 전까지)
    await expect(a2).toBeVisible()
  })

  test('실행 중인 작업도 확인창을 거쳐 취소한다(문구가 다르고, 닫으면 요청을 보내지 않는다)', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs(JOBS)
    await page.goto('/console/tasks/generating?job=a1')
    const detail = page.getByRole('region', { name: '작업 상세' })
    await detail.getByRole('button', { name: '취소' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('만드는 중인 작업을 취소할까요?')
    await expect(dialog).toContainText('이미 쓴 비용은 돌아오지 않아요')
    await dialog.getByRole('button', { name: '취소', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    expect(api.sent.some((r) => r.path.endsWith('/cancel'))).toBe(false)
    await detail.getByRole('button', { name: '취소' }).click()
    await dialog.getByRole('button', { name: '작업 취소' }).click()
    await expect(dialog).toHaveCount(0)
    expect(api.sent.some((r) => r.path === '/api/admin/task-gen/a1/cancel')).toBe(true)
  })

  test('과제 만들기 화면: 진행 목록이 없고, 제목 옆 버튼 배지가 있고, 위에 방식 카드가 있다', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs(JOBS)
    await page.goto('/console/tasks/new')
    await expect(page.getByRole('region', { name: '진행 목록' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: /만드는 중인 과제/ }).getByTestId('gen-badge')).toHaveText('2')
    // 오른쪽 요약 패널과 단계 표시는 없다
    await expect(page.getByRole('complementary', { name: '고른 값 요약' })).toHaveCount(0)
    // 방식 카드 두 장이 폼 위에 있고, 기본은 자동 생성이다
    const cards = page.getByRole('radiogroup', { name: '만드는 방식' })
    await expect(cards.getByRole('radio', { name: /^자동 생성/ })).toHaveAttribute('aria-checked', 'true')
    const cardBox = await cards.boundingBox()
    const formBox = await page.getByRole('form', { name: '자동 생성' }).boundingBox()
    expect(cardBox && formBox).toBeTruthy()
    expect(cardBox!.y + cardBox!.height).toBeLessThanOrEqual(formBox!.y)
    await cards.getByRole('radio', { name: /^직접 만들기/ }).click()
    await expect(page.getByRole('form', { name: '직접 만들기' })).toBeVisible()
  })

  test('작업이 끝나면 과제 목록에 새로고침 없이 나타난다', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs([JOBS[0]])
    await page.goto('/console/tasks')
    await page.getByRole('tab', { name: /검수 전/ }).click()
    await expect(page.getByText('방금 만든 로그 분석기')).toHaveCount(0)
    api.finishJob('a1', 'N9', '방금 만든 로그 분석기')
    await expect(page.getByText('방금 만든 로그 분석기')).toBeVisible({ timeout: 10_000 })
  })

  test('조회 간격: 도는 작업이 있으면 3초, 모두 끝나면 30초로 바뀐다', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs([JOBS[0]])
    let calls = 0
    page.on('request', (r) => {
      if (new URL(r.url()).pathname === '/api/admin/task-gen/jobs') calls++
    })
    await page.clock.install()
    await page.goto('/console/tasks/generating')
    await expect.poll(() => calls).toBe(1)
    await page.clock.runFor(3100)
    await expect.poll(() => calls).toBe(2)
    await page.clock.runFor(3100)
    await expect.poll(() => calls).toBe(3)
    // 모두 끝나면 긴 간격
    api.seedJobs([JOBS[2]])
    await page.clock.runFor(3100)
    await expect.poll(() => calls).toBe(4)
    // 다음 간격은 4번째 응답을 화면이 받은 뒤에 잰다. 응답이 반영('완료됨' 줄이 나타남)되기 전에 시계를 돌리면 30초 타이머가 그 뒤에 걸려 어긋난다
    await expect(page.getByTestId('gen-ended-head')).toBeVisible()
    await page.clock.runFor(10_000)
    await page.waitForTimeout(200)
    expect(calls).toBe(4)
    await page.clock.runFor(21_000)
    await expect.poll(() => calls).toBe(5)
  })

  test('두 버튼은 세 화면에서 같은 컴포넌트(같은 testid·모양)로 보이고, 도는 작업이 없으면 배지가 없다', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs(JOBS)
    const cls = async (id: string) => (await page.getByTestId(id).first().getAttribute('class')) ?? ''
    // 과제 목록: 둘 다 있다(큰 크기)
    await page.goto('/console/tasks')
    await expect(page.getByTestId('create-task-btn')).toBeVisible()
    await expect(page.getByTestId('generating-btn')).toHaveAttribute('data-live', 'true')
    await expect(page.getByTestId('gen-badge')).toHaveText('2')
    await expect(page.getByTestId('generating-btn')).toHaveAccessibleName('만드는 중인 과제, 진행 중 2개')
    const big = { create: await cls('create-task-btn'), gen: await cls('generating-btn') }
    // 과제 만들기 화면: 만드는 중인 과제 버튼만 (제목 옆)
    await page.goto('/console/tasks/new')
    await expect(page.getByTestId('generating-btn')).toBeVisible()
    await expect(page.getByTestId('gen-badge')).toHaveText('2')
    // 만드는 중인 과제 페이지: 과제 만들기로 돌아가는 같은 버튼
    await page.goto('/console/tasks/generating')
    await expect(page.getByTestId('create-task-btn')).toBeVisible()
    // 크기(h-12 ↔ h-10)만 다르고 나머지 모양 클래스는 같다
    const strip = (c: string) =>
      c
        .split(/\s+/)
        .filter((x) => !/^(h-1[02]|px-[56]|text-\[1[56]px\])$/.test(x))
        .sort()
        .join(' ')
    expect(strip(await cls('create-task-btn'))).toBe(strip(big.create))
    // 도는 작업이 없으면 차분하다: 배지·진행 점 없음
    api.seedJobs([JOBS[2]])
    await page.goto('/console/tasks')
    await expect(page.getByTestId('generating-btn')).toHaveAttribute('data-live', 'false')
    await expect(page.getByTestId('gen-badge')).toHaveCount(0)
    await expect(page.getByTestId('generating-btn')).toHaveAccessibleName('만드는 중인 과제')
  })

  test("끝난 작업은 '완료됨' 아래 알림처럼: 상태 아이콘·안 읽음 점·끝난 시각, 새로고침 버튼, 안내 문구 없음", async ({ page }) => {
    const api = await mockApi(page)
    const mins = (n: number) => new Date(Date.now() - n * 60_000).toISOString()
    api.seedJobs([
      ...JOBS.slice(0, 2),
      { ...JOBS[2], finishedAt: mins(3) },
      job({
        jobId: 'e1',
        batchId: 'b2',
        status: 'DONE',
        step: '완료',
        taskCode: 'N8',
        passed: true,
        topic: '끝난 묶음 주제',
        createdAt: at(0),
        finishedAt: mins(125),
      }),
    ])
    let calls = 0
    page.on('request', (r) => {
      if (new URL(r.url()).pathname === '/api/admin/task-gen/jobs') calls++
    })
    await page.goto('/console/tasks/generating')
    const jobs = page.getByTestId('gen-job')
    const card = (title: string) => jobs.filter({ has: page.getByRole('button', { name: new RegExp(`^${title} 자세히 보기`) }) })
    // '진행 중' 탭에는 진행 중 두 개, '완료됨' 탭에는 끝난 작업(최근에 끝난 것이 위). 접힘 줄은 없다
    await expect(page.getByTestId('gen-done-toggle')).toHaveCount(0)
    await expect(page.getByTestId('gen-ended-head')).toContainText(/완료됨\s*2/)
    await expect(page.getByTestId('gen-ended-count')).toHaveText('2')
    await expect(page.getByTestId('gen-summary')).toContainText(/진행 중\s*2/)
    await expect(jobs).toHaveCount(2)
    await expect(jobs.nth(0)).toHaveAttribute('data-state', 'live')
    await expect(jobs.nth(1)).toHaveAttribute('data-state', 'live')
    await expect(card('진행 주제').getByTestId('unread-dot')).toHaveCount(0)
    await page.getByTestId('gen-ended-head').click()
    await expect(jobs).toHaveCount(2)
    await expect(jobs.nth(0)).toContainText('완료 주제')
    await expect(jobs.nth(1)).toContainText('끝난 묶음 주제')
    // 끝났다는 게 한눈에: 완료 상태, 안 읽음 점, 끝난 시각
    await expect(card('완료 주제')).toHaveAttribute('data-unread', 'true')
    await expect(card('완료 주제').getByTestId('unread-dot')).toHaveCount(1)
    await expect(card('완료 주제').getByTestId('job-ago')).toHaveText('3분 전')
    await expect(card('끝난 묶음 주제').getByTestId('job-ago')).toHaveText('2시간 전')
    await expect(page.getByRole('button', { name: '완료 주제 자세히 보기, 완료됨' })).toBeVisible()

    // 안내 문구는 없고, 새로고침 아이콘 버튼 하나가 바로 다시 불러온다
    await expect(page.getByText(/3초마다|새로 불러와요|나갔다 와도/)).toHaveCount(0)
    const refresh = page.getByRole('button', { name: '새로고침' })
    await expect(refresh).toHaveAttribute('title', /마지막 갱신 \d{2}:\d{2}:\d{2}/)
    const before = calls
    await refresh.click()
    await expect.poll(() => calls).toBeGreaterThan(before)
  })

  test('탭 글씨는 한 줄, 새로고침은 아이콘만, 탭을 바꿔도 오른쪽 버튼 위치가 그대로다', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs(JOBS)
    const refresh = page.getByTestId('gen-refresh')
    const box = async () => (await refresh.boundingBox())!
    for (const width of [1280, 1024]) {
      await page.setViewportSize({ width, height: 800 })
      await page.goto('/console/tasks/generating')
      await expect(refresh).toBeVisible()
      await expect(refresh).toHaveText('')
      await expect(refresh).toHaveAttribute('aria-label', '새로고침')
      const tabs = [page.getByTestId('gen-active-tab'), page.getByTestId('gen-ended-head')]
      // 탭 글씨 높이는 한 줄(줄바꿈이면 글줄 높이의 두 배)
      for (const t of tabs) expect((await t.boundingBox())!.height, `탭 높이 ${width}px`).toBeLessThanOrEqual(44)
      await page.waitForTimeout(600) // 진입 애니메이션과 목록 글꼴이 자리 잡은 뒤에 잰다
      const before = await box()
      const tabBefore = (await tabs[0].boundingBox())!
      await tabs[1].click()
      await expect(tabs[1]).toHaveAttribute('aria-selected', 'true')
      await page.waitForTimeout(400)
      const after = await box()
      const same = (a: number[], b: number[], msg: string) => a.forEach((v, i) => expect(Math.abs(v - b[i]), msg).toBeLessThanOrEqual(1))
      same([after.x, after.y, after.width, after.height], [before.x, before.y, before.width, before.height], `새로고침 위치 ${width}px`)
      const tabAfter = (await tabs[0].boundingBox())!
      same([tabAfter.x, tabAfter.y, tabAfter.width], [tabBefore.x, tabBefore.y, tabBefore.width], `탭 위치 ${width}px`)
      await tabs[0].click()
      await expect(tabs[0]).toHaveAttribute('aria-selected', 'true')
      await page.waitForTimeout(400)
      const back = await box()
      same([back.x, back.y], [before.x, before.y], `돌아온 새로고침 위치 ${width}px`)
    }
  })

  test('목록 탭을 바꿔도 오른쪽 상세 영역(머리, 탭 줄, 본문 칸)의 위치와 크기가 그대로다', async ({ page }) => {
    const api = await mockApi(page)
    // 완료 쪽을 길게 만들어 탭에 따라 목록 높이(스크롤바)가 크게 달라지게 한다
    const many = Array.from({ length: 14 }, (_, i) =>
      job({
        jobId: `m${i}`,
        batchId: 'b9',
        status: 'DONE',
        step: '완료',
        taskCode: `M${i}`,
        passed: true,
        topic: `끝난 주제 ${i}`,
        createdAt: at(10 + i),
        finishedAt: at(10 + i),
      }),
    )
    api.seedJobs([JOBS[0], ...many])
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/console/tasks/generating?job=a1')
    const detail = page.getByRole('region', { name: '작업 상세' })
    await expect(detail.getByRole('heading', { name: '진행 주제' })).toBeVisible()
    const parts = [detail, detail.locator('header'), detail.getByRole('tablist'), detail.getByRole('tabpanel')]
    const snap = async () =>
      Promise.all(
        parts.map(async (p) => {
          const b = (await p.boundingBox())!
          return [b.x, b.y, b.width].map(Math.round)
        }),
      )
    await page.waitForTimeout(800)
    const before = await snap()
    await page.getByTestId('gen-ended-head').click()
    await expect(page.getByTestId('gen-job')).toHaveCount(14)
    await page.waitForTimeout(600)
    expect(await snap(), '완료됨 탭').toEqual(before)
    await page.getByTestId('gen-active-tab').click()
    await expect(page.getByTestId('gen-job')).toHaveCount(1)
    await page.waitForTimeout(600)
    expect(await snap(), '진행 중 탭으로 복귀').toEqual(before)
  })

  test('끝난 작업은 열어도 목록에 남고, X로 하나씩 빠진다. 새로고침해도 다시 안 나온다', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs([
      ...JOBS,
      job({ jobId: 'e1', batchId: 'b2', status: 'FAILED', error: '시간 초과', topic: '실패 주제', createdAt: at(0), finishedAt: at(5) }),
    ])
    await page.goto('/console/tasks/generating')
    const jobs = page.getByTestId('gen-job')
    const card = (title: string) => jobs.filter({ has: page.getByRole('button', { name: new RegExp(`^${title} 자세히 보기`) }) })
    await expect(jobs).toHaveCount(2)
    // 진행 중 작업에는 비우기 X가 없다
    await expect(card('진행 주제').getByTestId('gen-clear-one')).toHaveCount(0)
    await page.getByTestId('gen-ended-head').click()
    await expect(jobs).toHaveCount(2)

    // 끝난 작업을 열어도 남는다: 점만 꺼지고 seen 호출은 없다
    await card('완료 주제')
      .getByRole('button', { name: /자세히 보기/ })
      .click()
    await expect(card('완료 주제')).not.toHaveAttribute('data-unread', 'true')
    await page.getByRole('button', { name: /^실패 주제 자세히 보기/ }).click()
    await page.waitForTimeout(300)
    await expect(card('완료 주제')).toBeVisible()
    await expect(card('실패 주제')).toBeVisible()
    await expect(jobs).toHaveCount(2)
    expect(api.sent.some((r) => r.path.endsWith('/seen'))).toBe(false)
    // 새로고침해도 읽음 기록이 남아 점은 꺼진 채
    await page.reload()
    await expect(card('완료 주제')).not.toHaveAttribute('data-unread', 'true')

    // X: 열어 둔 카드를 비우면 하나만 빠지고 상세도 닫힌다
    await card('실패 주제').getByTestId('gen-clear-one').focus()
    await page.keyboard.press('Enter')
    await expect.poll(() => api.sent.some((r) => r.path === '/api/admin/task-gen/e1/seen')).toBe(true)
    await expect(card('실패 주제')).toHaveCount(0)
    await expect(card('완료 주제')).toBeVisible()
    await expect(jobs).toHaveCount(1)
    await expect(page.getByRole('region', { name: '작업 상세' })).toHaveCount(0)
    // 새로고침해도 다시 안 나온다. 주소로 직접 들어오면 상세는 보인다
    await page.goto('/console/tasks/generating')
    await expect(card('실패 주제')).toHaveCount(0)
    await page.goto('/console/tasks/generating?job=a3')
    await expect(page.getByRole('region', { name: '작업 상세' })).toBeVisible()
  })

  test('비우기: 끝난 작업이 한 번에 빠지고 진행 중은 남는다', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs([
      ...JOBS,
      job({ jobId: 'e1', batchId: 'b2', status: 'CANCELED', topic: '취소 주제', createdAt: at(0), finishedAt: at(4) }),
    ])
    await page.goto('/console/tasks/generating')
    const jobs = page.getByTestId('gen-job')
    await expect(jobs).toHaveCount(2)
    await page.getByTestId('gen-ended-head').click()
    await expect(jobs).toHaveCount(2)
    await expect(page.getByTestId('gen-seen-all')).toHaveText('비우기')
    await page.getByTestId('gen-seen-all').click()
    await expect.poll(() => api.sent.some((r) => r.path === '/api/admin/task-gen/seen-all')).toBe(true)
    await expect(page.getByTestId('gen-done-empty')).toBeVisible()
    await expect(page.getByTestId('gen-ended-count')).toHaveText('0')
    await page.getByTestId('gen-active-tab').click()
    await expect(jobs).toHaveCount(2)
    await expect(jobs.nth(0)).toHaveAttribute('data-state', 'live')
  })

  test('빈 상태: 작업이 없어도 큰 안내 상자 없이 탭 아래 한 줄만, 끝난 것만 있어도 진행 중 자리에 한 줄', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs([])
    await page.goto('/console/tasks/generating')
    await expect(page.getByTestId('gen-active-tab')).toBeVisible()
    await expect(page.getByTestId('gen-idle')).toHaveText('지금 진행 중인 작업은 없어요')
    await expect(page.getByTestId('gen-empty')).toHaveCount(0)
    await expect(page.getByText('아직 만드는 과제가 없어요')).toHaveCount(0)

    api.seedJobs([job({ jobId: 'e1', status: 'CANCELED', topic: '취소 주제', createdAt: at(0), finishedAt: at(4) })])
    await page.reload()
    await expect(page.getByTestId('gen-idle')).toHaveText('지금 진행 중인 작업은 없어요')
    await expect(page.getByTestId('gen-empty')).toHaveCount(0)
    await expect(page.getByTestId('gen-job')).toHaveCount(0)
    await page.getByTestId('gen-ended-head').click()
    await expect(page.getByTestId('gen-job')).toHaveCount(1)
  })

  test('삭제된 과제는 완료와 다르게: 흐린 점선 카드·휴지통·취소선·삭제됨 배지', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs([
      JOBS[2],
      job({
        jobId: 'd1',
        batchId: 'b2',
        status: 'DONE',
        step: '완료',
        taskCode: null,
        taskDeleted: true,
        passed: true,
        topic: '지운 과제 주제',
        createdAt: at(0),
        finishedAt: at(4),
      }),
    ])
    await page.goto('/console/tasks/generating?list=done')
    const jobs = page.getByTestId('gen-job')
    const gone = jobs.filter({ has: page.getByRole('button', { name: /^지운 과제 주제 자세히 보기/ }) })
    const done = jobs.filter({ has: page.getByRole('button', { name: /^완료 주제 자세히 보기/ }) })
    await expect(gone).toHaveAttribute('data-state', 'deleted')
    await expect(done).toHaveAttribute('data-state', 'done')
    await expect(gone.getByTestId('deleted-badge')).toHaveText('삭제됨')
    await expect(done.getByTestId('deleted-badge')).toHaveCount(0)
    await expect(gone).toHaveClass(/border-dashed/)
    await expect(gone.getByText('지운 과제 주제')).toHaveClass(/line-through/)
    // 삭제된 작업도 열어 보면 남고, X로 비우면 빠진다
    await gone.getByRole('button', { name: /자세히 보기/ }).click()
    await expect(gone).toBeVisible()
    await gone.getByTestId('gen-clear-one').click()
    await expect.poll(() => api.sent.some((r) => r.path === '/api/admin/task-gen/d1/seen')).toBe(true)
    await expect(gone).toHaveCount(0)
  })

  test('작업 카드는 상태별로 다르게 보인다: 진행 중 / 실패 / 완료, 선택한 카드 표시, 진행 막대', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs([
      ...JOBS, // a1 진행(설계도 작성 중), a2 대기, a3 완료
      job({ jobId: 'f1', batchId: 'b3', status: 'FAILED', error: '시간 초과', topic: '실패 주제', track: 'BIZ', createdAt: at(21) }),
    ])
    await page.goto('/console/tasks/generating?job=a3')
    const jobs = page.getByTestId('gen-job')
    // 묶음 카드는 없다: 작업 하나마다 카드 하나
    await expect(page.getByTestId('gen-group')).toHaveCount(0)
    // 끝난 작업도 접힘 없이 바로 보인다
    await expect(page.getByTestId('gen-done-toggle')).toHaveCount(0)
    const card = (title: string) => jobs.filter({ has: page.getByRole('button', { name: new RegExp(`^${title} 자세히 보기`) }) })
    await expect(card('실패 주제')).toHaveAttribute('data-state', 'failed')
    await expect(card('완료 주제')).toHaveAttribute('data-state', 'done')
    await expect(card('진행 주제')).toHaveCount(0) // 끝난 작업이 열려 있어 '완료됨' 탭이 보인다
    await page.getByTestId('gen-active-tab').click()
    await expect(card('진행 주제')).toHaveAttribute('data-state', 'live')
    await expect(card('대기 주제')).toHaveAttribute('data-state', 'live')
    // 고른 카드만 aria-current 와 ring
    await expect(card('진행 주제')).not.toHaveClass(/ring-2/)
    // 진행 중 카드에만 얇은 진행 막대(생성 단계 = 1/3), 끝난 카드에는 없다
    await expect(card('진행 주제').locator('[style*="scaleX(0.12)"]')).toHaveCount(1)
    // 정보 한 줄: 분 · 방식 · 상태 (직군 글자는 화면에 없고 title 에만)
    await expect(card('진행 주제')).toContainText('40분')
    await expect(card('진행 주제')).toContainText('즉시')
    await page.getByTestId('gen-ended-head').click()
    await expect(page.getByRole('button', { name: /^완료 주제 자세히 보기/ })).toHaveAttribute('aria-current', 'true')
    await expect(card('완료 주제')).toHaveClass(/ring-2/)
    await expect(card('완료 주제').getByTestId('gen-bar')).toHaveAttribute('style', /scaleX\(1\)/) // 끝난 카드는 막대가 가득 찬 채 끝난 색
    await expect(card('실패 주제')).not.toContainText('비개발')
    await expect(page.getByRole('button', { name: /^실패 주제 자세히 보기/ })).toHaveAttribute('title', /비개발/)
    // '진행 목록' 글씨는 화면에 없고 화면 읽기용 제목으로만 남는다
    await expect(page.getByRole('region', { name: '진행 목록' })).toBeAttached()
    await expect(page.getByRole('heading', { name: '진행 목록' })).toHaveClass(/sr-only/)
  })
  test('분·방식 칩은 각자 색이 보인다(중립 칩과 배경이 달라야 한다)', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs([
      job({
        jobId: 'c1',
        status: 'RUNNING',
        step: '설계도 작성 중',
        topic: '칩 20',
        minutes: 20,
        mode: 'BATCH',
        deadlineAt: new Date(2026, 10, 27, 18, 30).toISOString(),
        createdAt: at(1),
      }),
      job({ jobId: 'c2', status: 'QUEUED', queuePosition: 1, topic: '칩 40', minutes: 40, mode: 'NOW', createdAt: at(2) }),
      job({ jobId: 'c3', status: 'QUEUED', queuePosition: 2, topic: '칩 60', minutes: 60, mode: 'NOW', createdAt: at(3) }),
    ])
    await page.goto('/console/tasks/generating')
    const jobs = page.getByTestId('gen-job')
    await expect(jobs).toHaveCount(3)
    const bg = (card: number, text: string) =>
      jobs
        .nth(card)
        .locator('span.rounded-md')
        .filter({ hasText: text })
        .first()
        .evaluate((el) => getComputedStyle(el).backgroundColor)
    const m20 = await bg(0, '20')
    const m40 = await bg(1, '40')
    const m60 = await bg(2, '60')
    const saving = await bg(0, '절약')
    const instant = await bg(1, '즉시')
    console.log('chip colors', { m20, m40, m60, saving, instant })
    expect(new Set([m20, m40, m60, saving, instant]).size).toBe(5)
    // 배치 마감 시각은 카드에 없다
    await expect(jobs.nth(0)).not.toContainText('~18:30')
  })
  test('진행 막대는 단계가 나아갈수록 더 차고, 결과를 기다리는 중에도 채움이 남는다', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs([
      job({ jobId: 'p1', status: 'RUNNING', step: '설계도 작성 중', topic: '막대 설계', createdAt: at(1) }),
      job({ jobId: 'p2', status: 'RUNNING', step: '정답 쪽 작성 중', topic: '막대 정답', createdAt: at(2) }),
      job({
        jobId: 'p3',
        status: 'RUNNING',
        step: '정답 쪽 작성 중',
        waitingBatch: true,
        mode: 'BATCH',
        topic: '막대 대기',
        createdAt: at(3),
      }),
    ])
    await page.goto('/console/tasks/generating')
    const jobs = page.getByTestId('gen-job')
    await expect(jobs).toHaveCount(3)
    const scale = (n: number) =>
      jobs
        .nth(n)
        .getByTestId('gen-bar')
        .evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a)
    await expect.poll(() => scale(1)).toBeGreaterThan(0.6)
    const [design, answer, waiting] = [await scale(0), await scale(1), await scale(2)]
    console.log('bar scale', { design, answer, waiting })
    expect(design).toBeLessThan(0.2)
    expect(answer).toBeGreaterThan(design)
    expect(waiting).toBeGreaterThan(0.6)
    // 진행 중 카드는 보라 그라데이션 테두리 없이 흰 카드
    await expect(jobs.nth(0)).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  })
  test('단계 계획이 오면 카드는 칸 막대와 글자, 상세는 단계 이름을 보인다. 마감 시각은 상세에만 있다', async ({ page }) => {
    const mk = (keys: string[]) =>
      keys.map((k) => ({
        key: k,
        name: NAMES[k],
        group: k === 'SAVE' ? 'SAVE' : ['CODE_CHECK', 'GATE', 'SOLO', 'TRANSLATE'].includes(k) ? 'CHECK' : 'BUILD',
      }))
    const NAMES: Record<string, string> = {
      BLUEPRINT: '설계도',
      WRITING: '글',
      CODE: '시작 코드',
      ANSWER: '정답',
      FILLER: '자료',
      CODE_CHECK: '코드 검사',
      GATE: '관문',
      SOLO: '풀이',
      TRANSLATE: '언어판',
      SAVE: '저장',
    }
    const dev = mk(['BLUEPRINT', 'WRITING', 'CODE', 'ANSWER', 'FILLER', 'CODE_CHECK', 'GATE', 'SOLO', 'TRANSLATE', 'SAVE'])
    const biz = mk(['BLUEPRINT', 'FILLER', 'WRITING', 'ANSWER', 'CODE_CHECK', 'GATE', 'SOLO', 'SAVE'])
    const api = await mockApi(page)
    api.seedJobs([
      job({
        jobId: 'a1',
        status: 'RUNNING',
        step: '시작 코드 작성 중',
        stepKey: 'CODE',
        attempt: 1,
        stepDetail: null,
        redoKeys: [],
        steps: dev,
        mode: 'BATCH',
        deadlineAt: new Date(2026, 10, 27, 18, 30).toISOString(),
        topic: '개발 단계',
        createdAt: at(1),
      }),
      job({
        jobId: 'a2',
        status: 'RUNNING',
        step: '글 작성 중',
        stepKey: 'WRITING',
        attempt: 2,
        stepDetail: null,
        redoKeys: ['WRITING', 'ANSWER'],
        steps: dev,
        topic: '다시 단계',
        createdAt: at(2),
      }),
      job({
        jobId: 'a3',
        status: 'RUNNING',
        step: '관문 검사 중',
        stepKey: 'GATE',
        attempt: 1,
        stepDetail: '결과 기다리는 중',
        redoKeys: [],
        steps: biz,
        track: 'BIZ',
        topic: '비개발 단계',
        createdAt: at(3),
      }),
      job({ jobId: 'a4', status: 'RUNNING', step: '설계도 작성 중', topic: '옛 응답', createdAt: at(4) }),
    ])
    await page.goto('/console/tasks/generating')
    const jobs = page.getByTestId('gen-job')
    await expect(jobs).toHaveCount(4)
    await expect(jobs.nth(0).getByTestId('gen-plan-cell')).toHaveCount(10)
    await expect(jobs.nth(2).getByTestId('gen-plan-cell')).toHaveCount(8)
    await expect(jobs.nth(0).getByTestId('gen-stage')).toHaveCount(0)
    await expect(jobs.nth(0).getByTestId('gen-plan-bar')).toHaveAttribute('aria-valuenow', '3')
    await expect(jobs.nth(0).getByTestId('gen-plan-bar')).toHaveAttribute('aria-valuemax', '10')
    await expect(jobs.nth(0).getByTestId('gen-plan-bar')).toHaveAttribute('title', /시작 코드/)
    await expect(jobs.nth(1).getByTestId('gen-plan-bar')).toHaveAttribute('aria-valuenow', '2')
    await expect(jobs.nth(1).getByTestId('gen-stage-retry')).toHaveText('다시 2차')
    await expect(jobs.nth(0).getByTestId('gen-plan-cell').nth(5)).toHaveAttribute('title', '코드 검사')
    await expect(jobs.nth(0)).not.toContainText('18:30')
    // 칸 수가 달라도 막대 전체 폭은 같다
    const w = (n: number) =>
      jobs
        .nth(n)
        .getByTestId('gen-plan-bar')
        .evaluate((el) => Math.round(el.getBoundingClientRect().width))
    expect(await w(0)).toBe(await w(2))
    // 옛 응답(stepKey 없음)은 지금처럼 막대
    await expect(jobs.nth(3).getByTestId('gen-bar')).toBeVisible()
    await expect(jobs.nth(3).getByTestId('gen-plan-bar')).toHaveCount(0)
    // 상세
    await jobs.nth(0).getByRole('button').first().click()
    const detail = page.getByRole('region', { name: '작업 상세' })
    await expect(detail.getByTestId('gen-plan-step')).toHaveCount(10)
    await expect(detail.getByTestId('gen-plan-step').nth(2)).toHaveAttribute('data-state', 'active')
    await expect(detail.getByTestId('gen-plan-step').nth(0)).toHaveAttribute('data-state', 'done')
    await expect(detail).toContainText('마감 18:30')
    await jobs.nth(2).getByRole('button').first().click()
    await expect(detail.getByTestId('gen-detail')).toHaveText('결과 기다리는 중')
  })
  test('@shot 상세 머리: 진행 중 / 완료 단계 아이콘', async ({ page }, info) => {
    const api = await mockApi(page)
    api.seedJobs(JOBS)
    for (const [id, name] of [
      ['a1', 'running'],
      ['a3', 'done'],
    ]) {
      await page.goto(`/console/tasks/generating?job=${id}`)
      const head = page.getByRole('region', { name: '작업 상세' }).locator('header')
      await expect(head.getByRole('list', { name: '생성 단계' })).toBeVisible()
      await page.waitForTimeout(700)
      await head.screenshot({ path: `.shots/gen-stepper-${name}-${info.project.name}.png` })
    }
  })
})
