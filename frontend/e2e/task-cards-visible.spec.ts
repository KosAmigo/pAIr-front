// 과제 목록 카드가 자리만 차지하고 안 보이는 문제(opacity 0에 멈춤) 회귀 검사.
// 탭·검색·직군 거르기로 카드가 다시 생겨도 모든 카드가 끝내 opacity 1이어야 한다.
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './mock'

const search = (page: Page) => page.getByRole('searchbox', { name: '과제 검색' })

/** 목록 카드(li) 전부가 opacity 1로 끝나는지 기다린다. 카드가 하나도 없으면 실패한다. */
async function expectAllCardsVisible(page: Page) {
  const cards = page.locator('main ul > li').filter({ has: page.locator('h3') })
  await expect(cards.first()).toBeAttached()
  await expect
    .poll(async () => cards.evaluateAll((els) => els.map((e) => getComputedStyle(e).opacity)), { timeout: 5000 })
    .not.toContain('0')
  await expect
    .poll(async () => cards.evaluateAll((els) => els.every((e) => getComputedStyle(e).opacity === '1')), { timeout: 5000 })
    .toBe(true)
}

for (const reduced of [false, true]) {
  test(`탭·검색·직군을 바꿔도 카드가 모두 보인다${reduced ? ' (움직임 줄이기)' : ''}`, async ({ page }) => {
    test.setTimeout(90_000)
    if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' })
    await mockApi(page)
    await page.goto('/console/tasks')
    await expect(page.getByRole('tab')).toHaveCount(3)
    await expectAllCardsVisible(page)

    // 탭 오가기
    for (const name of [/^자가진단/, /^실전/, /검수 전/, /^자가진단/, /검수 전/]) {
      await page.getByRole('tab', { name }).click()
      await expectAllCardsVisible(page)
    }

    // 검색으로 줄였다가 지우면 빠졌던 카드가 새로 생긴다(예전엔 여기서 투명하게 남았다)
    await page.getByRole('tab', { name: /검수 전/ }).click()
    await search(page).fill('로그')
    await expectAllCardsVisible(page)
    await search(page).fill('')
    await expectAllCardsVisible(page)
    await expect(page.locator('main ul > li').filter({ has: page.locator('h3') })).toHaveCount(2)

    // 새로고침
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('tab')).toHaveCount(3)
    await expectAllCardsVisible(page)
  })
}
