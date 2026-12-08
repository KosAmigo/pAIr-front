// 홈 상단 navbar: 로고 왼쪽 끝 = hero 제목 왼쪽 끝, 오른쪽 버튼 오른쪽 여백 = 왼쪽 여백.
import { expect, test } from '@playwright/test'

for (const [w, h] of [
  [1280, 800],
  [1440, 900],
  [1920, 1080],
] as const) {
  test(`홈 navbar 정렬 ${w}px`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/')
    const title = page.getByRole('heading', { level: 1 })
    await expect(title).toBeVisible()
    const header = page.locator('header').first()
    const logo = (await header.getByRole('link', { name: 'pAIr 처음으로' }).boundingBox())!
    const t = (await title.boundingBox())!
    const right = (await header.getByRole('link', { name: '회원가입' }).boundingBox())!
    const rightGap = w - (right.x + right.width)
    console.log(`${w}: logo.left=${logo.x} title.left=${t.x} rightGap=${rightGap}`)
    expect(Math.abs(logo.x - t.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(rightGap - logo.x)).toBeLessThanOrEqual(1)
  })
}
