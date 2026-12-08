// 콘솔 "점검 미통과" 탭: 응시자를 열면 점검 결과와 사진이 웹캠 | 휴대폰으로 나뉘어 보인다.
// @shot 은 .shots/env-check/ 에 스크린샷을 남긴다(저장소에는 올리지 않는다).
import { expect, test, type Page } from '@playwright/test'
import { mockApi } from './mock'

/** 1×1 JPEG */
const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  'base64',
)

const item = (id: string, label: string, status: string, detail = '') => ({ id, label, status, detail })

async function setup(page: Page, phone: unknown) {
  await mockApi(page)
  const session = {
    id: 7,
    companyId: 1,
    title: '11월 신입 코딩 시험',
    startsAt: '2026-11-20T01:00:00Z',
    endsAt: '2026-11-20T03:00:00Z',
    proctoring: true,
    phase: 'LIVE',
    taskIds: [],
    participants: 1,
    entered: 1,
    submitted: 0,
    canceledAt: null,
    unreviewedEvents: 0,
    createdAt: '2026-11-01T00:00:00Z',
  }
  const participant = {
    id: 21,
    name: '김응시',
    email: 'kim@example.test',
    inviteStatus: 'SENT',
    inviteError: null,
    invitedAt: '2026-11-19T00:00:00Z',
    remindedAt: null,
    enteredAt: '2026-11-20T01:00:30Z',
    startedAt: '2026-11-20T01:01:00Z',
    submittedAt: null,
    attempts: {},
    linkExpired: false,
  }
  const envCheck = {
    source: 'SAVED',
    updatedAt: '2026-11-20T01:00:20Z',
    result: {
      pc: {
        items: [
          item('browser', '브라우저', 'pass'),
          item('link', '서버 연결 (업로드 지연)', 'fail', '연결이 너무 느립니다.'),
          item('ears', '양쪽 귀', 'pass'),
        ],
      },
      phone,
    },
  }
  const photos = [
    { id: 1, participantId: 21, stage: 'EAR_LEFT', sizeBytes: 900, capturedAt: '2026-11-20T01:00:10Z', deleted: false },
    { id: 2, participantId: 21, stage: 'WRIST', sizeBytes: 900, capturedAt: '2026-11-20T01:00:12Z', deleted: false },
    { id: 3, participantId: 21, stage: 'PHONE_SETUP', sizeBytes: 900, capturedAt: '2026-11-20T01:00:15Z', deleted: false },
  ]
  await page.route(
    (url) => url.pathname.startsWith('/api/console/sessions/7'),
    async (route) => {
      const path = new URL(route.request().url()).pathname.replace('/api/console/sessions/7', '')
      const json = (data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) })
      if (path === '') return json({ session, serverNow: '2026-11-20T02:00:00Z', closedAt: null, participants: [participant] })
      if (path === '/env-check-failures') {
        return json([
          {
            participantId: 21,
            name: '김응시',
            email: 'kim@example.test',
            enteredAt: '2026-11-20T01:00:30Z',
            checkedAt: '2026-11-20T01:00:20Z',
            noticeSent: false,
            failed: [
              { id: 'link', label: '서버 연결 (업로드 지연)', detail: '연결이 너무 느립니다.', channel: 'WEBCAM' },
              { id: 'phone_no_smartwatch', label: '스마트워치 없음', detail: '손목에서 스마트워치가 보입니다.', channel: 'PHONE' },
            ],
          },
        ])
      }
      if (path === '/participants/21/env-check') return json(envCheck)
      if (path === '/participants/21/env-check/photos') return json(photos)
      if (path.startsWith('/env-check/photos/')) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: JPEG })
      return json([])
    },
  )
  await page.goto('/console/sessions/7')
  await page.getByRole('tab', { name: /점검 미통과/ }).click()
  await page.getByRole('button', { name: '김응시 점검 결과 보기' }).click()
}

test('@shot 응시자를 열면 웹캠 | 휴대폰 탭으로 점검 결과와 사진이 나뉜다', async ({ page }, info) => {
  await setup(page, {
    items: [
      item('phone_keyboard', '키보드 인식', 'pass', '인식되었습니다.'),
      item('phone_no_smartwatch', '스마트워치 없음', 'fail', '손목에서 스마트워치가 보입니다.'),
    ],
  })
  const tabs = page.getByRole('tablist', { name: '점검 채널' })
  const card = page.getByRole('region', { name: '환경 점검과 안내' })

  // 위쪽 표의 "실패한 항목"에는 항목마다 웹캠·휴대폰 채널 표시가 붙는다
  const row = page.getByRole('row', { name: /김응시/ })
  await expect(row.getByText('웹캠', { exact: true })).toBeVisible()
  await expect(row.getByText('휴대폰', { exact: true })).toBeVisible()
  await expect(row.getByText('스마트워치 없음')).toBeVisible()

  // 처음에는 실패가 있는 채널(웹캠)이 열려 있다
  await expect(tabs.getByRole('tab', { name: /^웹캠/ })).toHaveAttribute('aria-selected', 'true')
  await expect(card.getByText('서버 연결 (업로드 지연)')).toBeVisible()
  await expect(card.getByText('스마트워치 없음')).toHaveCount(0)
  await expect(card.getByRole('img', { name: '왼쪽 귀 사진' })).toBeVisible()
  await expect(card.getByRole('img', { name: '손목 사진' })).toBeVisible()
  await expect(card.getByRole('img', { name: '휴대폰 점검 미통과 사진' })).toHaveCount(0)
  await page.screenshot({ path: `.shots/env-check/${info.project.name}-webcam.png`, fullPage: true })

  // 휴대폰 탭: 휴대폰 점검 항목과 휴대폰 사진만
  await tabs.getByRole('tab', { name: /^휴대폰/ }).click()
  await expect(tabs.getByRole('tab', { name: /^휴대폰/ })).toHaveAttribute('aria-selected', 'true')
  await expect(card.getByText('스마트워치 없음')).toBeVisible()
  await expect(card.getByText('서버 연결 (업로드 지연)')).toHaveCount(0)
  await expect(card.getByRole('img', { name: '휴대폰 점검 미통과 사진' })).toBeVisible()
  await expect(card.getByRole('img', { name: '왼쪽 귀 사진' })).toHaveCount(0)
  await page.screenshot({ path: `.shots/env-check/${info.project.name}-phone.png`, fullPage: true })
})

test('휴대폰 점검 결과가 없으면 휴대폰 탭에 없음 안내를 보인다', async ({ page }) => {
  await setup(page, null)
  await page
    .getByRole('tablist', { name: '점검 채널' })
    .getByRole('tab', { name: /^휴대폰/ })
    .click()
  await expect(page.getByText('휴대폰 점검 결과가 없습니다.')).toBeVisible()
})
