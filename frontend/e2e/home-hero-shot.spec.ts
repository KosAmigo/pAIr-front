// @shot 홈 첫 화면(히어로) 위치 확인. .shots/home-hero/ 에 해상도별 스크린샷을 남긴다(저장소에는 올리지 않는다).
import { test, expect } from '@playwright/test'

const SIZES: [number, number][] = [
  [1440, 900],
  [1280, 800],
  [1366, 768],
  [1920, 1080],
]
for (const [w, h] of SIZES) {
  test(`@shot 홈 첫 화면 ${w}x${h}: 글씨와 버튼이 스크롤 없이 보인다`, async ({ page }) => {
    const tag = process.env.SHOT_TAG ?? 'after'
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/')
    await page.waitForTimeout(4500)
    await page.screenshot({ path: `.shots/home-hero/${tag}-${w}x${h}.png` })
    const btn = page.getByRole('link', { name: /자가진단 시작/ }).first()
    await expect(btn).toBeVisible()
    const box = (await btn.boundingBox())!
    expect(box.y + box.height, '버튼 아래쪽이 첫 화면 안').toBeLessThanOrEqual(h)
  })
}
