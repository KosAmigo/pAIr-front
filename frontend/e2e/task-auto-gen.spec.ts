// 과제 만들기 – 자동 생성 탭: 폼 → 주제 미리보기(빼기·다시 받기) → 만들기 → '만드는 중인 과제' 페이지의 목록(대기·진행·완료) → 대기 취소.
// 그리고 탭이 주소에 남는지, 직접 만들기의 배치 선택이 요청 본문에 들어가는지.
import { expect, test } from '@playwright/test'
import { mockApi } from './mock'

test.describe('자동 생성', () => {
  test('폼 기본값: 절약이 기본이고 방식·마감은 처음부터 펼쳐져 있다', async ({ page }) => {
    const api = await mockApi(page)
    await page.goto('/console/tasks/new')
    await expect(page.getByRole('heading', { name: '과제 만들기', level: 1 })).toBeVisible()
    await expect(page.getByRole('radio', { name: /^자동 생성/ })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByRole('radio', { name: /^직접 만들기/ })).toHaveAttribute('aria-checked', 'false')
    expect(new URL(page.url()).searchParams.has('tab')).toBe(false)

    // 직군 기본값은 개발: 아무것도 안 고르고 주제를 받아도 개발 기준으로 요청한다(미선택 오류 없음)
    await expect(page.getByRole('radio', { name: /^개발/ })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByRole('radio', { name: /^비개발/ })).toHaveAttribute('aria-checked', 'false')
    await expect(page.getByTestId('cost-estimate')).toBeVisible()
    await page.getByRole('button', { name: /^주제 추천받기/ }).click()
    await expect.poll(() => api.sent.find((r) => r.path.endsWith('/auto/preview'))?.body.track).toBe('DEV')
    await expect(page.getByRole('alert')).toHaveCount(0)

    // 기본값: 골고루(칩이 처음부터 보임), 자가진단, 10개, 절약 · 마감 3시간. 방식·마감은 접힌 줄 없이 처음부터 보인다
    await expect(page.getByRole('radio', { name: '골고루' })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByTestId('minutes-mix-split').locator('.mix-chip')).toHaveCount(3)
    await expect(page.getByRole('radio', { name: /^자가진단/ })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByLabel('개수')).toHaveValue('10')
    await expect(page.getByRole('button', { name: /방식 · 마감/ })).toHaveCount(0)
    await expect(page.getByRole('radio', { name: '절약' })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByRole('radio', { name: '즉시' })).toHaveAttribute('aria-checked', 'false')
    await expect(page.getByRole('radio', { name: '일반' })).toHaveCount(0)
    await expect(page.getByRole('radiogroup', { name: '마감' })).toHaveAttribute('aria-disabled', 'false')
    await expect(page.getByRole('radio', { name: /^3시간/ })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByTestId('mode-hint')).toHaveText('배치로 보내 비용이 즉시의 절반이에요')
    await expect(page.getByTestId('deadline-hint')).toHaveText('최대 3시간 기다리고, 그때까지 안 끝난 호출은 즉시 호출로 바꿔요')
    // 마감 설명은 고른 시간을 따라간다
    await page.getByRole('radio', { name: /^12시간/ }).click()
    await expect(page.getByTestId('deadline-hint')).toHaveText('최대 12시간 기다리고, 그때까지 안 끝난 호출은 즉시 호출로 바꿔요')
    await page.getByRole('radio', { name: /^12시간/ }).press('ArrowLeft') // 방향키로 옆 항목(6시간) → 한 번 더 3시간
    await expect(page.getByRole('radio', { name: /^6시간/ })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByRole('radio', { name: /^6시간/ })).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(page.getByRole('radio', { name: /^3시간/ })).toHaveAttribute('aria-checked', 'true')

    // 즉시: 마감은 같은 자리에서 흐리게 꺼지고, 눌러도 바뀌지 않는다
    await page.getByRole('radio', { name: '즉시' }).click()
    await expect(page.getByRole('radiogroup', { name: '마감' })).toHaveAttribute('aria-disabled', 'true')
    await expect(page.getByTestId('mode-hint')).toHaveText('바로 호출해 빨리 끝나요')
    await page.getByRole('radio', { name: /^6시간/ }).click({ force: true })
    await page.getByRole('radio', { name: '절약' }).click()
    await expect(page.getByRole('radio', { name: /^3시간/ })).toHaveAttribute('aria-checked', 'true')
  })

  test('개수 스테퍼: +/−, 끝값에서 비활성, 직접 입력(범위 고정·빈 값·문자), 최대 20', async ({ page }) => {
    const api = await mockApi(page)
    await page.goto('/console/tasks/new')
    const count = page.getByLabel('개수')
    const plus = page.getByRole('button', { name: '하나 늘리기' })
    const minus = page.getByRole('button', { name: '하나 줄이기' })
    await expect(count).toHaveValue('10')
    await plus.click()
    await expect(count).toHaveValue('11')
    await minus.click()
    await minus.click()
    await expect(count).toHaveValue('9')
    // 한 덩어리: − 왼쪽 끝부터 + 오른쪽 끝까지 120px 이하, 9 ↔ 10 으로 자리수가 바뀌어도 −·+ 위치가 같다
    // 누를 때 살짝 줄어드는 연출(transform)과 상관없이 레이아웃 자리(offsetLeft)로 잰다
    const xs = async () => [await minus.evaluate((e: HTMLElement) => e.offsetLeft), await plus.evaluate((e: HTMLElement) => e.offsetLeft)]
    const at9 = await xs()
    const plusW = await plus.evaluate((e: HTMLElement) => [e.offsetWidth, e.offsetHeight])
    expect(at9[1] + plusW[0] - at9[0]).toBeLessThanOrEqual(120)
    expect(plusW[1]).toBeGreaterThanOrEqual(40) // 누르는 영역은 충분히
    await plus.click()
    await expect(count).toHaveValue('10')
    expect(await xs()).toEqual(at9)
    await minus.click()

    // 범위 밖은 끝값으로 고정(Enter 로 확정)
    await count.fill('99')
    await count.press('Enter')
    await expect(count).toHaveValue('20')
    await expect(plus).toBeDisabled()
    await expect(minus).toBeEnabled()
    await count.fill('0')
    await count.blur()
    await expect(count).toHaveValue('1')
    await expect(minus).toBeDisabled()
    await plus.click()
    await expect(count).toHaveValue('2')

    // 빈 값·문자는 원래 값으로 돌아간다. Esc 는 입력 취소
    await count.fill('')
    await count.blur()
    await expect(count).toHaveValue('2')
    await count.fill('abc')
    await count.press('Enter')
    await expect(count).toHaveValue('2')
    await count.fill('15')
    await count.press('Escape')
    await expect(count).toHaveValue('2')
    // 키보드: 입력 칸에서 위·아래 화살표
    await count.focus()
    await count.press('ArrowUp')
    await expect(count).toHaveValue('3')

    // 꾹 누르면 연속으로 늘고, 20 에서 멈춘다
    await count.fill('17')
    await count.press('Enter')
    const box = (await plus.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await expect(count).toHaveValue('20', { timeout: 5_000 })
    await page.mouse.up()
    await expect(plus).toBeDisabled()

    // 20개로 주제를 받으면 요청 개수도 20
    await page.getByRole('radio', { name: /^개발/ }).click()
    await page.getByRole('button', { name: /^주제 추천받기/ }).click()
    await expect.poll(() => api.sent.find((r) => r.path.endsWith('/auto/preview'))?.body.count).toBe(20)
  })

  test('미리보기 → 카드 빼기 → 다시 받기(exclude) → 만들기 → 새 페이지의 목록 → 대기 취소', async ({ page }) => {
    const api = await mockApi(page)
    await page.goto('/console/tasks/new')
    await page.getByRole('radio', { name: /^개발/ }).click()
    await page.getByLabel('개수').fill('4')
    await page.getByLabel('개수').press('Enter')
    await page.getByRole('radio', { name: /^6시간/ }).click()
    await page.getByRole('button', { name: /^주제 추천받기/ }).click()

    // 같은 화면 아래에 펼쳐진다: 설정 폼이 그대로 있고 주소도 그대로
    await expect(page.getByRole('region', { name: '주제 미리보기' })).toBeVisible()
    await expect(page.getByLabel('개수')).toBeVisible()
    const cards = page.getByRole('article')
    await expect(cards).toHaveCount(4)
    expect(api.sent.find((r) => r.path.endsWith('/auto/preview'))!.body).toEqual({ track: 'DEV', minutesMix: true, count: 4 })

    // 카드 빼기
    await page.getByRole('button', { name: /자동 주제 1.* 빼기/ }).click()
    await expect(cards).toHaveCount(3)

    // 다시 받기: 본 것(뺀 것 포함) 4개를 exclude 로
    await page.getByRole('button', { name: '다시 받기' }).click()
    await expect(page.getByRole('article').getByText(/자동 주제 5/)).toBeVisible()
    await expect(cards).toHaveCount(4)
    const again = api.sent.filter((r) => r.path.endsWith('/auto/preview')).at(-1)!
    expect(again.body.exclude).toHaveLength(4)
    expect(again.body.exclude[0]).toContain('자동 주제 1')

    await page.getByRole('button', { name: /자동 주제 5.* 빼기/ }).click()
    await expect(cards).toHaveCount(3)
    // 설정(개수)을 바꾸면 받은 주제가 낡았다고 알리고 만들기를 막는다. 되돌리면 풀린다
    await page.getByRole('button', { name: '하나 늘리기' }).click()
    await expect(page.getByText('받은 주제가 낡았어요')).toBeVisible()
    await expect(page.getByRole('button', { name: '이대로 만들기' })).toBeDisabled()
    await page.getByRole('button', { name: '하나 줄이기' }).click()
    await expect(page.getByText('받은 주제가 낡았어요')).toHaveCount(0)
    await expect(page.getByRole('button', { name: '이대로 만들기' })).toBeEnabled()
    await page.getByRole('button', { name: '이대로 만들기' }).click()

    const auto = api.sent.find((r) => r.path === '/api/admin/task-gen/auto')!
    expect(auto.body).toMatchObject({ track: 'DEV', minutesMix: true, usage: 'SELF', count: 3, mode: 'BATCH', batchDeadlineHours: 6 })
    expect(auto.body.topics).toHaveLength(3)
    expect(auto.body.topics[0]).toHaveProperty('trapType')

    // 만들기 뒤엔 만드는 중인 과제 페이지로 가고, 방금 만든 묶음의 첫 작업(a1)이 골라져 있다
    await expect(page).toHaveURL(/\/console\/tasks\/generating\?job=a1/)
    // 진행 목록: '진행 중' 탭에는 진행·대기 카드, '완료됨' 탭에는 끝난 작업(a3)이 안 읽음으로 있다
    const list = page.getByRole('region', { name: '진행 목록' })
    const rows = list.getByTestId('gen-job')
    await expect(rows).toHaveCount(2)
    await expect(page.getByTestId('gen-ended-head')).toContainText(/완료됨\s*1/)
    await expect(rows.nth(0).getByRole('status')).toHaveText('생성 중')
    await expect(rows.nth(0)).toContainText('설계도 작성 중')
    await expect(rows.nth(0)).not.toContainText('15:05') // 마감 시각은 카드에 없고 상세에만 있다
    await expect(rows.nth(1).getByRole('status')).toHaveText('대기 1번째')
    await page.getByTestId('gen-ended-head').click()
    await expect(rows).toHaveCount(1)
    await expect(rows.nth(0).getByRole('status')).toHaveText('통과')
    await expect(rows.nth(0)).toHaveAttribute('data-unread', 'true')
    await expect(rows.nth(0)).toContainText('통과 1 · 경고 1 · 실패 0')
    await page.getByTestId('gen-active-tab').click()

    // 대기·진행 중인 것에 취소 버튼이 있고, 누르면 확인창이 뜬다(완료된 것에는 없다)
    await expect(list.getByRole('button', { name: /취소/ })).toHaveCount(2)
    await rows.nth(1).getByRole('button', { name: /취소/ }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('대기 중인 작업을 취소할까요?')
    await dialog.getByRole('button', { name: '작업 취소' }).click()
    await expect(dialog).toHaveCount(0)
    // 취소된 작업은 '완료됨' 쪽으로 내려간다
    await expect(page.getByTestId('gen-ended-head')).toContainText(/완료됨\s*2/)
    await page.getByTestId('gen-ended-head').click()
    await expect(list.getByRole('status').filter({ hasText: '취소됨' })).toHaveCount(1)
    expect(api.sent.some((r) => r.path === '/api/admin/task-gen/a2/cancel')).toBe(true)
    await expect(list.getByRole('button', { name: /취소/ })).toHaveCount(0)
  })

  test('제한 시간 골고루: 나뉘는 개수 표시, 요청 본문, 카드의 시간, 비용 합', async ({ page }) => {
    const api = await mockApi(page)
    await page.goto('/console/tasks/new')
    const split = page.getByTestId('minutes-mix-split')
    await expect(split).toHaveAttribute('data-on', 'true') // 기본이 골고루
    await expect(split.locator('.mix-chip')).toHaveCount(3)
    await page.getByRole('radio', { name: '60분' }).click()
    await expect(split).toHaveAttribute('data-on', 'false')
    await expect(split.locator('.mix-chip')).toHaveCount(0)
    const row = async () => (await page.getByRole('radiogroup', { name: '제한 시간' }).boundingBox())!
    const sib = async () => (await page.getByLabel('개수').boundingBox())!
    const off = { t: await row(), s: await sib() }
    await page.getByRole('radio', { name: '골고루' }).click()
    await expect(page.getByRole('radio', { name: '골고루' })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByRole('radio', { name: '60분' })).toHaveAttribute('aria-checked', 'false')
    await expect(split).toHaveText('20분 ×340분 ×460분 ×3') // 기본 10개
    const on = { t: await row(), s: await sib() }
    expect(on.t.height).toBe(off.t.height)
    expect(on.s.height).toBe(off.s.height)
    expect(on.s.y - on.t.y).toBeCloseTo(off.s.y - off.t.y, 0) // 제한 시간 칸과 개수 칸의 위아래 차이가 그대로(입장 연출로 전체가 살짝 움직여도 무관)
    expect(on.s.x).toBeCloseTo(off.s.x, 0)
    const before = await page.getByRole('radiogroup', { name: '제한 시간' }).boundingBox()
    await page.getByLabel('개수').fill('5')
    await page.getByLabel('개수').press('Enter')
    await expect(split).toHaveText('20분 ×140분 ×260분 ×2')
    expect((await page.getByRole('radiogroup', { name: '제한 시간' }).boundingBox())!.y).toBe(before!.y)

    // 비용: 시간대별로 불러 더한다(절약 0.15 × 5, 최대 0.4 × 5)
    await expect(page.getByTestId('cost-estimate')).toContainText('예상 $0.75')
    expect(api.sent.some((r) => r.path === '/api/admin/task-gen/cost-estimate?track=DEV&minutes=40&mode=BATCH&count=2')).toBe(true)

    await page.getByRole('button', { name: /^주제 추천받기/ }).click()
    expect(api.sent.find((r) => r.path.endsWith('/auto/preview'))!.body).toEqual({ track: 'DEV', minutesMix: true, count: 5 })
    const cards = page.getByRole('article')
    await expect(cards).toHaveCount(5)
    await expect(page.getByTestId('topic-minutes')).toHaveText(['20분', '40분', '40분', '60분', '60분'])

    // 하나 빼면 남은 주제의 실제 시간으로 비용을 센다
    await page.getByRole('button', { name: /자동 주제 1.* 빼기/ }).click()
    await expect(cards).toHaveCount(4)
    await expect(page.getByTestId('cost-estimate')).toContainText('예상 $0.60')
    await page.getByRole('button', { name: '이대로 만들기' }).click()
    const auto = api.sent.find((r) => r.path === '/api/admin/task-gen/auto')!
    expect(auto.body).toMatchObject({ track: 'DEV', minutesMix: true, count: 4 })
    expect(auto.body).not.toHaveProperty('minutes')
    expect(auto.body.topics.map((t: { minutes: number }) => t.minutes)).toEqual([40, 40, 60, 60])
  })

  test('골고루를 끄고 시간을 고르면 예전처럼 minutes 하나로 보낸다', async ({ page }) => {
    const api = await mockApi(page)
    await page.goto('/console/tasks/new')
    await page.getByRole('radio', { name: '골고루' }).click()
    await page.getByRole('radio', { name: '40분' }).click()
    await expect(page.getByTestId('minutes-mix-split')).toHaveAttribute('data-on', 'false')
    await page.getByRole('button', { name: /^주제 추천받기/ }).click()
    await expect(page.getByRole('article')).toHaveCount(10)
    expect(api.sent.find((r) => r.path.endsWith('/auto/preview'))!.body).toEqual({ track: 'DEV', minutes: 40, count: 10 })
    await expect(page.getByTestId('topic-minutes')).toHaveCount(0)
  })

  test('주제 미리보기 생략은 topics 없이 보낸다', async ({ page }) => {
    const api = await mockApi(page)
    await page.goto('/console/tasks/new')
    await page.getByRole('radio', { name: /^비개발/ }).click()
    await page.getByRole('radio', { name: '20분' }).click()
    await page.getByRole('radio', { name: /^실전/ }).click()
    await page.getByRole('radio', { name: '즉시' }).click()
    await page.getByLabel('개수').fill('3')
    await page.getByRole('button', { name: /^주제 추천받기/ }).click()
    await expect(page.getByRole('article')).toHaveCount(3)
    await page.getByRole('button', { name: '주제 미리보기 생략' }).click()
    await expect(page).toHaveURL(/\/console\/tasks\/generating\?job=a1/)
    const auto = api.sent.find((r) => r.path === '/api/admin/task-gen/auto')!
    expect(auto.body).toEqual({ track: 'BIZ', minutes: 20, count: 3, usage: 'LIVE', mode: 'NOW' })
    await expect(page.getByRole('button', { name: '서버가 고른 주제 1 자세히 보기' })).toBeVisible()
  })

  test('생략 누르면 대기 표시가 보이고, 응답 후 넘어간다', async ({ page }) => {
    await mockApi(page)
    let release: () => void = () => {}
    const gate = new Promise<void>((res) => (release = res))
    await page.route('**/api/admin/task-gen/auto', async (route) => {
      await gate
      await route.fallback()
    })
    await page.goto('/console/tasks/new')
    await page.getByRole('button', { name: '주제 미리보기 생략' }).click()
    await expect(page.getByRole('button', { name: /주제 정하는 중/ })).toBeDisabled()
    await expect(page.getByRole('button', { name: /^주제 추천받기/ })).toBeDisabled()
    await expect(page.getByText('주제를 고르고 바로 생성을 시작해요')).toBeVisible()
    await expect(page).toHaveURL(/\/console\/tasks\/new/)
    release()
    await expect(page).toHaveURL(/\/console\/tasks\/generating\?job=a1/)
  })

  test('이미 시작해서 취소할 수 없으면(409) 쉬운 말로 알려 준다', async ({ page }) => {
    await mockApi(page)
    await page.route('**/api/admin/task-gen/*/cancel', (route) =>
      route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ message: 'x' }) }),
    )
    await page.goto('/console/tasks/new')
    await page.getByRole('radio', { name: /^개발/ }).click()
    await page.getByLabel('개수').fill('3')
    await page.getByLabel('개수').blur()
    await page.getByRole('button', { name: '주제 미리보기 생략' }).click()
    await expect(page).toHaveURL(/\/console\/tasks\/generating/)
    await page.getByRole('button', { name: /취소/ }).last().click()
    await page.getByRole('dialog').getByRole('button', { name: '작업 취소' }).click()
    await expect(page.getByRole('dialog').getByRole('alert').filter({ hasText: '이미 끝나서 취소할 수 없어요' })).toBeVisible()
  })

  test('배치 대기 중(waitingBatch)이면 단계 대신 배치 대기와 마감을 보여 준다', async ({ page }) => {
    await mockApi(page)
    const deadline = new Date(2026, 10, 26, 18, 30).toISOString()
    await page.route('**/api/admin/task-gen/jobs*', (route) =>
      route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify([
          {
            jobId: 'w1',
            batchId: null,
            status: 'RUNNING',
            step: '설계도 작성 중',
            waitingBatch: true,
            mode: 'BATCH',
            deadlineAt: deadline,
            topic: '배치 주제',
            track: 'DEV',
            minutes: 40,
            checks: [],
            error: null,
            taskCode: null,
            createdAt: deadline,
          },
        ]),
      }),
    )
    await page.goto('/console/tasks/generating')
    const row = page.getByRole('region', { name: '진행 목록' }).getByTestId('gen-job')
    await expect(row.getByRole('status')).toHaveText('결과 기다리는 중')
    await expect(row.getByRole('status')).toHaveClass(/sr-only/)
    await expect(row).toContainText('절약')
    await expect(row).not.toContainText('18:30') // 마감 시각은 카드에 없고 상세에만 있다
  })
})

test.describe('방식 카드와 직접 만들기', () => {
  test('방식은 주소에 남아 새로고침해도 유지된다', async ({ page }) => {
    await mockApi(page)
    await page.goto('/console/tasks/new')
    await page.getByRole('radio', { name: /^직접 만들기/ }).click()
    await expect(page).toHaveURL(/tab=manual/)
    await expect(page.getByLabel('함정')).toBeVisible()
    await expect(page.getByLabel('개수')).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('radio', { name: /^직접 만들기/ })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByLabel('함정')).toBeVisible()
    await page.getByRole('radio', { name: /^자동 생성/ }).click()
    expect(new URL(page.url()).searchParams.has('tab')).toBe(false)
    await expect(page.getByLabel('개수')).toBeVisible()
  })

  test('직접 만들기도 절약이 기본이고, 마감을 고르면 요청 본문에 들어간다', async ({ page }) => {
    const api = await mockApi(page)
    await page.goto('/console/tasks/new?tab=manual')
    await page.getByRole('radio', { name: /^개발/ }).click()
    await page.getByLabel('상황', { exact: true }).fill('주문 취소 재고 복구')
    await page.getByLabel('함정').fill('취소가 두 번 오면 재고가 두 번 늘어남')
    await expect(page.getByRole('radio', { name: '절약' })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByRole('radiogroup', { name: '마감' })).toHaveAttribute('aria-disabled', 'false')
    await page.getByRole('radio', { name: '즉시' }).click()
    await expect(page.getByRole('radiogroup', { name: '마감' })).toHaveAttribute('aria-disabled', 'true') // 즉시: 같은 자리에서 흐리게
    await page.getByRole('radio', { name: '절약' }).click()
    await page.getByRole('radio', { name: /^12시간/ }).click()
    await expect(page.getByRole('radio', { name: /^12시간/ })).toHaveAttribute('aria-checked', 'true')
    await page.getByRole('button', { name: '만들기', exact: true }).click()
    await expect(page.getByText(/과제를 만들었어요/)).toBeVisible({ timeout: 15_000 })
    const gen = api.sent.find((r) => r.path === '/api/admin/task-gen')!
    expect(gen.body).toMatchObject({ track: 'DEV', mode: 'BATCH', batchDeadlineHours: 12 })
  })
})

test.describe('세 언어 안내', () => {
  test('개발이어도 세 언어 안내 문구는 없다', async ({ page }) => {
    await mockApi(page)
    for (const url of ['/console/tasks/new', '/console/tasks/new?tab=manual']) {
      await page.goto(url)
      await page.getByRole('radio', { name: /^개발/ }).click()
      await expect(page.getByTestId('three-languages-note')).toHaveCount(0)
      await expect(page.getByText('세 언어')).toHaveCount(0)
    }
  })
})

test.describe('절약 ↔ 즉시 전환은 레이아웃을 움직이지 않는다', () => {
  for (const [name, url, action] of [
    ['자동 생성', '/console/tasks/new', /^주제 추천받기/],
    ['직접 만들기', '/console/tasks/new?tab=manual', /^만들기$/],
  ] as const) {
    test(`${name}: 아래 버튼·폼 높이가 같고, 마감 줄은 항상 있다`, async ({ page }) => {
      await mockApi(page)
      await page.goto(url)
      const btn = page.getByRole('button', { name: action }).last()
      const form = page.getByRole('form', { name })
      await expect(page.getByTestId('mode-hint').last()).toHaveText('배치로 보내 비용이 즉시의 절반이에요')
      // 글꼴이 다 불러와지고 폼이 들어오는 연출이 끝난 뒤에 잰다(글꼴이 바뀌면 버튼 폭이 달라진다)
      await page.evaluate(async () => {
        await document.fonts.ready
        // 끝없이 도는 연출(반복 무한)은 기다리지 않는다
        const finite = document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        await Promise.all(finite.map((a) => a.finished.catch(() => undefined)))
      })
      // 스크롤과 상관없이 비교하려고 폼 맨 위에서 버튼까지의 거리와 버튼 크기·x, 폼 높이를 잰다
      const measure = async () => {
        const [b, t] = [await btn.boundingBox(), await form.boundingBox()]
        return { dy: b!.y - t!.y, x: b!.x, w: b!.width, h: b!.height, formH: t!.height }
      }
      const b0 = await measure()
      await page.getByRole('radio', { name: '즉시' }).click()
      await expect(page.getByRole('radiogroup', { name: '마감' })).toHaveAttribute('aria-disabled', 'true')
      await expect(page.getByTestId('mode-hint').last()).toHaveText('바로 호출해 빨리 끝나요')
      expect(await measure()).toEqual(b0)
      await page.getByRole('radio', { name: '절약' }).click()
      expect(await measure()).toEqual(b0)
    })
  }
})

test.describe('방식 카드', () => {
  test('고른 카드가 분명하고, 방향키로 고를 수 있다', async ({ page }) => {
    await mockApi(page)
    await page.goto('/console/tasks/new')
    const group = page.getByRole('radiogroup', { name: '만드는 방식' })
    const auto = group.getByRole('radio', { name: /^자동 생성/ })
    const manual = group.getByRole('radio', { name: /^직접 만들기/ })
    await expect(auto).toHaveAttribute('aria-checked', 'true')
    await expect(auto).toContainText('AI가 주제까지 골라 여러 개를 한 번에')
    await expect(manual).toContainText('주제와 함정을 정해 1개')
    // 고르기 전후로 카드 크기가 같다
    const size = async (l: typeof auto) => Math.round((await l.boundingBox())!.height)
    const h0 = [await size(auto), await size(manual)]
    await auto.focus()
    await page.keyboard.press('ArrowRight')
    await expect(manual).toHaveAttribute('aria-checked', 'true')
    await expect(manual).toBeFocused()
    await expect(page).toHaveURL(/tab=manual/)
    await expect(page.getByLabel('함정')).toBeVisible()
    expect([await size(auto), await size(manual)]).toEqual(h0)
    await page.keyboard.press('ArrowLeft')
    await expect(auto).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByLabel('개수')).toBeVisible()
    expect(new URL(page.url()).searchParams.has('tab')).toBe(false)
    // 고른 카드만 탭 순서에 들어간다(roving tabindex)
    await expect(manual).toHaveAttribute('tabindex', '-1')
  })

  test('좁은 폭(모바일 343px)에서도 폼 안의 내용이 넘치지 않는다', async ({ page }) => {
    await mockApi(page)
    // 콘솔 틀 자체는 데스크톱 폭이라, 폼이 놓이는 칸만 모바일 폭으로 좁혀 본다
    for (const url of ['/console/tasks/new', '/console/tasks/new?tab=manual']) {
      await page.goto(url)
      await expect(page.getByRole('radiogroup', { name: '제한 시간' })).toBeVisible()
      await page.evaluate(() => {
        const wrap = document.querySelector('[role=group][aria-label]')!.parentElement!
        wrap.style.width = '343px'
      })
      const over = await page.evaluate(() => {
        const wrap = document.querySelector('[role=group][aria-label]')!.parentElement!
        const right = wrap.getBoundingClientRect().right
        return [...wrap.querySelectorAll('button,input,textarea,p')]
          .filter((e) => e.getBoundingClientRect().right > right + 1)
          .map((e) => e.textContent?.slice(0, 20))
      })
      expect(over).toEqual([])
    }
  })
})
