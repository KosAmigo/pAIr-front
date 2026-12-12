// 공통 HTTP 응답 읽기: JSON 이 아닌 응답에서 깨지지 않고, 서버 오류의 code·message·status·body 를 보존한다
import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import { ApiError, apiErrorFrom, call, readResponse } from '../src/api.ts'

const res = (status, body, type = 'application/json') => new Response(body, { status, headers: { 'Content-Type': type } })

describe('readResponse', () => {
  it('JSON 본문은 그대로 돌려준다', async () => {
    assert.deepEqual(await readResponse(res(200, '{"a":1}')), { a: 1 })
  })

  it('빈 본문과 204 는 null 이다', async () => {
    assert.equal(await readResponse(res(200, '')), null)
    assert.equal(await readResponse(new Response(null, { status: 204 })), null)
  })

  it('성공인데 JSON 이 아니면(HTML) 상태가 담긴 ApiError 로 던진다', async () => {
    await assert.rejects(
      readResponse(res(200, '<html>proxy</html>', 'text/html')),
      (e) => e instanceof ApiError && e.status === 200 && /올바르지 않습니다/.test(e.message) && !/Unexpected token/.test(e.message),
    )
  })

  it('HTML 오류 페이지(502, 413)는 JSON 파싱 오류 없이 상태와 기본 문구를 가진다', async () => {
    for (const status of [502, 504, 413]) {
      await assert.rejects(
        readResponse(res(status, '<html>bad gateway</html>', 'text/html')),
        (e) => e instanceof ApiError && e.status === status && e.message === `요청 실패 (${status})` && e.code === undefined,
      )
    }
  })

  it('서버 오류 본문의 message, code, body 를 보존한다', async () => {
    const body = { message: '크레딧이 부족합니다. 필요: 5, 잔액: 2', code: 'INSUFFICIENT_CREDIT' }
    await assert.rejects(readResponse(res(402, JSON.stringify(body))), (e) => {
      assert.equal(e.status, 402)
      assert.equal(e.code, 'INSUFFICIENT_CREDIT')
      assert.equal(e.message, body.message)
      assert.deepEqual(e.body, body)
      return true
    })
  })

  it('code 가 문자열이 아니면 무시하고, message 가 없으면 기본 문구를 쓴다', async () => {
    await assert.rejects(
      readResponse(res(409, '{"code":5}')),
      (e) => e.status === 409 && e.code === undefined && e.message === '요청 실패 (409)',
    )
    await assert.rejects(readResponse(res(500, '"문자열 본문"')), (e) => e.status === 500 && e.message === '요청 실패 (500)')
  })
})

describe('apiErrorFrom', () => {
  it('REPORT_ASK_BUSY 같은 다른 코드도 그대로 담는다', () => {
    const e = apiErrorFrom(429, { message: '잠시 뒤에 다시 시도하세요', code: 'REPORT_ASK_BUSY' })
    assert.equal(e.code, 'REPORT_ASK_BUSY')
    assert.equal(e.status, 429)
  })
})

describe('call', () => {
  const realFetch = globalThis.fetch
  afterEach(() => {
    globalThis.fetch = realFetch
  })

  it('503 HTML 응답에서도 status 가 있는 ApiError 를 던진다', async () => {
    globalThis.fetch = async () => res(503, '<html>maintenance</html>', 'text/html')
    await assert.rejects(call('GET', '/api/anything'), (e) => e instanceof ApiError && e.status === 503)
  })

  it('204 는 null 을 돌려주고, 402 의 code 를 보존한다', async () => {
    globalThis.fetch = async () => new Response(null, { status: 204 })
    assert.equal(await call('DELETE', '/api/anything'), null)
    globalThis.fetch = async () => res(402, '{"message":"부족","code":"INSUFFICIENT_CREDIT"}')
    await assert.rejects(call('POST', '/api/anything', {}), (e) => e.code === 'INSUFFICIENT_CREDIT' && e.status === 402)
  })

  it('연결 실패 문구에 개발자용 안내(포트)가 없다', async () => {
    globalThis.fetch = async () => {
      throw new TypeError('fetch failed')
    }
    await assert.rejects(call('GET', '/api/anything'), (e) => e instanceof ApiError && !/8180|backend/.test(e.message))
  })
})
