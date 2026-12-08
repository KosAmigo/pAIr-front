// 홈 흐름 장면의 핀 카드(응시·채점·알림·감독): 아이콘 왼쪽 여백 = 글자 오른쪽 여백.
import { expect, test } from '@playwright/test'

for (const [w, h] of [
  [1280, 800],
  [1440, 900],
  [1920, 1080],
] as const) {
  test(`홈 핀 카드 좌우 여백 ${w}px`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/')
    await page.locator('.flow-scene').first().scrollIntoViewIfNeeded()
    await page.evaluate(() => document.fonts.ready)
    const seen = new Map<string, { left: number; right: number }>()
    const deadline = Date.now() + 60_000
    while (seen.size < 4 && Date.now() < deadline) {
      const rows = await page.evaluate(() =>
        [...document.querySelectorAll('.flow-scene .pin-card')].map((c) => {
          const body = c.querySelector('.pin-body2') as SVGRectElement
          const ic = c.querySelector('.pin-ic') as SVGPathElement
          const t = c.querySelector('.pin-t') as SVGTextElement
          const bx = body.x.baseVal.value,
            bw = body.width.baseVal.value
          const ib = ic.getBoundingClientRect(),
            bb = body.getBoundingClientRect()
          const k = bb.width / bw
          const left = ib.left - bb.left
          const tb = t.getBoundingClientRect()
          const len = t.getComputedTextLength() * k
          const right = bb.right - (tb.left + len)
          return { chip: t.textContent ?? '', left, right, bx }
        }),
      )
      for (const r of rows) if (r.chip && r.right > -50) seen.set(r.chip, { left: r.left, right: r.right })
      await page.waitForTimeout(400)
    }
    for (const [chip, v] of seen) console.log(`${w} ${chip}: left=${v.left.toFixed(1)} right=${v.right.toFixed(1)}`)
    expect(seen.size).toBeGreaterThan(0)
    for (const v of seen.values()) expect(Math.abs(v.left - v.right)).toBeLessThanOrEqual(3)
  })
}
