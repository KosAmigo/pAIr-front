// 서버 추론 감독(sv=1)에서 휴대폰 보조 캠 페이지가 자기 카메라 미리보기를 이 휴대폰에만 보여 주는지.
// /ws/vision 은 가짜로 받아 ready 만 돌려준다. 미리보기 때문에 사진 전송이 늘지 않는지도 본다.
// 서버 모드는 빌드 스위치가 켜진 개발 서버에서만 보인다:
//   VITE_SERVER_VISION_ENABLED=true E2E_PORT=5191 npx playwright test phone-preview --project=desktop-1280
// @shot 은 .shots/phone-preview/ 에 휴대폰 폭 스크린샷을 남긴다(저장소에는 올리지 않는다).
import { expect, test } from '@playwright/test'

test.skip(
  process.env.VITE_SERVER_VISION_ENABLED !== 'true',
  '서버 추론 감독 스위치(VITE_SERVER_VISION_ENABLED=true)로 띄운 개발 서버가 필요하다',
)
test.use({
  viewport: { width: 375, height: 740 },
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
  permissions: ['camera'],
})

test('@shot 서버 모드 휴대폰 미리보기: 같은 스트림을 띄우고 끄고 켤 수 있다', async ({ page }, info) => {
  test.setTimeout(45_000)
  let frames = 0
  await page.routeWebSocket(/\/ws\/vision/, (ws) => {
    ws.onMessage((m) => {
      if (typeof m !== 'string') {
        frames++
        return
      }
      if (m.includes('"hello"')) ws.send(JSON.stringify({ type: 'ready', mode: 'watch', vision: 'ok', rate: { fps: 1 } }))
    })
  })
  // 카메라를 몇 번 여는지 센다 (미리보기가 카메라를 다시 열면 안 된다)
  await page.addInitScript(() => {
    const md = navigator.mediaDevices
    const orig = md.getUserMedia.bind(md)
    ;(window as unknown as { __gum: number }).__gum = 0
    md.getUserMedia = (c) => {
      ;(window as unknown as { __gum: number }).__gum++
      return orig(c)
    }
  })
  await page.goto('/proctor/phone?p=TESTCODE&sv=1')
  await page.getByRole('button', { name: '보조 캠 시작' }).click()
  await expect(page.getByText('사진 송신 중')).toBeVisible({ timeout: 20_000 })

  const preview = page.getByLabel('내 휴대폰 카메라 미리보기')
  await expect(preview).toBeVisible()
  await expect.poll(() => preview.evaluate((v: HTMLVideoElement) => v.videoWidth), { timeout: 10_000 }).toBeGreaterThan(0)
  expect(await preview.evaluate((v: HTMLVideoElement) => v.muted && v.playsInline)).toBe(true)
  expect(await page.evaluate(() => (window as unknown as { __gum: number }).__gum)).toBe(1)
  await page.screenshot({ path: `.shots/phone-preview/on-${info.project.name}.png`, fullPage: true })

  const toggle = page.getByRole('button', { name: '미리보기 끄기' })
  const widthOn = (await toggle.boundingBox())?.width
  await toggle.click()
  await expect(preview).toHaveCount(0)
  const toggleOff = page.getByRole('button', { name: '미리보기 켜기' })
  expect((await toggleOff.boundingBox())?.width).toBe(widthOn) // 글자가 바뀌어도 폭이 같다
  await page.screenshot({ path: `.shots/phone-preview/off-${info.project.name}.png`, fullPage: true })

  // 미리보기를 꺼도 사진은 계속 나간다 (초당 1장 안팎, 미리보기 때문에 늘지 않는다)
  const before = frames
  await page.waitForTimeout(4_000)
  expect(frames - before).toBeGreaterThanOrEqual(2)
  expect(frames - before).toBeLessThanOrEqual(8)

  await toggleOff.click()
  await expect(page.getByLabel('내 휴대폰 카메라 미리보기')).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { __gum: number }).__gum)).toBe(1)
})
