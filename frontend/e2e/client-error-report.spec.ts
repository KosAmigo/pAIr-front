// 처리하지 못한 오류를 우리 서버(POST /api/client-errors)로 보낸다: 실제 브라우저에서 잡히는지, 주소 뒤의 비밀이 빠지는지, 같은 오류는 한 번만 가는지.
import { expect, test } from '@playwright/test'
import { mockApi } from './mock'

test('처리하지 못한 오류와 Promise 거부를 보내고, 주소 뒤 비밀은 빼며, 같은 오류는 한 번만 보낸다', async ({ page }) => {
  await mockApi(page)
  const posts: Record<string, string>[] = []
  await page.route('**/api/client-errors', async (route) => {
    posts.push(route.request().postDataJSON())
    await route.fulfill({ status: 204 })
  })

  await page.goto('/?invite=SECRET-TOKEN#frag')

  // 이벤트 루프 밖에서 던져 window 의 error 이벤트로 가게 한다(같은 오류를 두 번 던진다)
  await page.evaluate(() => {
    for (let i = 0; i < 2; i++)
      setTimeout(() => {
        throw new Error('e2e 시험 오류: 화면에서 터짐')
      }, 0)
    Promise.reject(new Error('e2e 시험 오류: 약속이 거부됨'))
  })

  await expect.poll(() => posts.length).toBeGreaterThanOrEqual(2)
  // 같은 오류는 한 번만 보낸다
  const thrown = posts.filter((p) => p.message.includes('화면에서 터짐'))
  const rejected = posts.filter((p) => p.message.includes('약속이 거부됨'))
  expect(thrown).toHaveLength(1)
  expect(rejected).toHaveLength(1)
  expect(thrown[0].kind).toBe('error')
  expect(rejected[0].kind).toBe('unhandledrejection')
  // 주소는 경로만: 초대 토큰 같은 비밀이 질의에 붙어도 보내지 않는다
  expect(thrown[0].page).toBe('/')
  expect(JSON.stringify(posts)).not.toContain('SECRET-TOKEN')
  expect(thrown[0].userAgent.length).toBeGreaterThan(0)
})
