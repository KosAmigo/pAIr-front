// 과제 만들기 비용: 만들기 전 예상 비용(자동 생성·직접 만들기 폼) + 만든 뒤 실제 비용(작업 목록·묶음 합계·상세).
import { expect, test } from '@playwright/test'
import { mockApi } from './mock'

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
const JOBS = [
  job({ jobId: 'a1', status: 'RUNNING', step: '설계도 작성 중', topic: '진행 주제', createdAt: at(1), costUsd: 0.12 }),
  job({ jobId: 'a2', status: 'QUEUED', queuePosition: 1, topic: '대기 주제', createdAt: at(2), costUsd: null }),
  job({ jobId: 'a3', status: 'DONE', step: '완료', taskCode: 'N7', passed: true, topic: '완료 주제', createdAt: at(3), costUsd: 0.27 }),
]

test.describe('예상 비용', () => {
  test('자동 생성 폼: 값이 바뀔 때마다 한 줄로 보이고, 기록이 적으면 어림값이라고 알려 준다', async ({ page }) => {
    const api = await mockApi(page)
    await page.goto('/console/tasks/new')
    const line = page.getByTestId('cost-estimate')
    // 직군 기본값이 개발이라 처음부터 개발 기준 비용이 보인다
    await expect(line).toBeVisible()
    expect(api.sent.some((r) => r.path.startsWith('/api/admin/task-gen/cost-estimate?track=DEV&'))).toBe(true)

    await page.getByRole('radio', { name: '60분' }).click() // 기본은 골고루라 한 시간으로 바꿔 센다
    await page.getByLabel('개수').fill('3')
    await page.getByLabel('개수').press('Enter')
    // 기본 방식은 절약. 금액은 이전 값에서 세어 가다가 새 값에 멈춘다
    await expect(line).toHaveText('예상 $0.45 최대 $1.20')
    expect(api.sent.some((r) => r.path === '/api/admin/task-gen/cost-estimate?track=DEV&minutes=60&mode=BATCH&count=3')).toBe(true)

    await page.getByRole('radio', { name: '즉시' }).click()
    await expect(line).toHaveText('예상 $0.90 최대 $2.40')

    await page.getByRole('radio', { name: '20분' }).click()
    await expect(line).toContainText('(어림값)')
  })

  test('예상 비용을 못 불러오면 조용히 숨기고 폼은 그대로 쓸 수 있다', async ({ page }) => {
    const api = await mockApi(page)
    api.failEstimate()
    await page.goto('/console/tasks/new')
    await page.getByRole('radio', { name: /^개발/ }).click()
    await expect(page.getByLabel('개수')).toBeVisible()
    await page.waitForTimeout(600)
    await expect(page.getByTestId('cost-estimate')).toHaveCount(0)
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^주제 추천받기/ })).toBeEnabled()
  })

  test('직접 만들기 폼에도 과제 하나 기준으로 보인다', async ({ page }) => {
    await mockApi(page)
    await page.goto('/console/tasks/new?tab=manual')
    await page.getByRole('radio', { name: /^개발/ }).click()
    await expect(page.getByTestId('cost-estimate')).toHaveText('예상 $0.15 최대 $0.40') // 기본은 절약
  })
})

test.describe('실제 비용', () => {
  test('목록: 대기는 안 보이고, 진행 중·끝남은 금액, 값이 없으면 안 보인다 · 진행 중 요약', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs(JOBS)
    await page.goto('/console/tasks/generating')
    const rows = page.getByTestId('gen-job')
    await expect(rows.nth(0).getByTestId('job-cost')).toHaveText('$0.12')
    await expect(rows.nth(1).getByTestId('job-cost')).toHaveCount(0)
    // 끝난 작업은 '완료됨' 탭에 있다
    await page.getByTestId('gen-ended-head').click()
    await expect(rows.nth(0).getByTestId('job-cost')).toHaveText('$0.27')
    // 묶음 합계는 없다
    await expect(page.getByTestId('group-cost')).toHaveCount(0)
  })

  test('상세: 진행 중·끝난 작업의 비용', async ({ page }) => {
    const api = await mockApi(page)
    api.seedJobs(JOBS)
    await page.goto('/console/tasks/generating?job=a1')
    await expect(page.getByTestId('detail-cost')).toHaveText('지금까지 $0.12')
    await page.goto('/console/tasks/generating?job=a3')
    await expect(page.getByTestId('detail-cost')).toHaveText('$0.27')
    await page.goto('/console/tasks/generating?job=a2')
    await expect(page.getByRole('region', { name: '작업 상세' })).toBeVisible()
    await expect(page.getByTestId('detail-cost')).toHaveCount(0)
  })
})
