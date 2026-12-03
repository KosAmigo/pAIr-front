import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import { AuthRequestError, authApi } from '../../src/auth/authApi.ts'
import { LEGAL_VERSIONS, PRIVACY_VERSION, TERMS_VERSION } from '../../src/legal/legalText.ts'

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
})

describe('이메일 인증 API', () => {
  it('이메일을 요청 본문으로 보내고 202 응답 메시지를 반환한다', async () => {
    let request
    globalThis.fetch = async (url, init) => {
      request = { url, init }
      return Response.json({ message: '인증 코드를 이메일로 보냈습니다.' }, { status: 202 })
    }

    const result = await authApi.requestEmailVerification('user@example.com')

    assert.equal(request.url, '/api/auth/email-verifications')
    assert.equal(request.init.method, 'POST')
    assert.equal(request.init.headers['Content-Type'], 'application/json')
    assert.deepEqual(JSON.parse(request.init.body), { email: 'user@example.com' })
    assert.deepEqual(result, { message: '인증 코드를 이메일로 보냈습니다.' })
  })

  it('가입 요청에 인증 코드를 포함한다', async () => {
    let request
    const session = { token: 'bearer-token', user: { id: 1, email: 'user@example.com', name: '사용자', role: 'USER', companyId: null, companyName: null } }
    globalThis.fetch = async (url, init) => {
      request = { url, init }
      return Response.json(session, { status: 201 })
    }

    const result = await authApi.signup('사용자', 'user@example.com', 'password123', '012345')

    assert.equal(request.url, '/api/auth/signup')
    assert.deepEqual(JSON.parse(request.init.body), {
      name: '사용자',
      email: 'user@example.com',
      password: 'password123',
      code: '012345',
      termsVersion: TERMS_VERSION,
      privacyVersion: PRIVACY_VERSION,
    })
    assert.deepEqual(result, session)
  })

  it('로그인 응답의 기업명과 기존 식별자 및 역할을 보존한다', async () => {
    const session = { token: 'bearer-token', user: { id: 2, email: 'manager@example.com', name: '담당자', role: 'MANAGER', companyId: 7, companyName: '테스트 기업' } }
    globalThis.fetch = async () => Response.json(session)
    assert.deepEqual(await authApi.login('manager@example.com', 'password123'), session)
  })

  it('오류 메시지와 재시도 제한 응답 헤더를 전달한다', async () => {
    globalThis.fetch = async () => Response.json(
      { message: '잠시 후 인증 코드를 다시 요청해 주세요.' },
      { status: 429, headers: { 'Retry-After': '12' } },
    )

    await assert.rejects(
      authApi.requestEmailVerification('user@example.com'),
      (error) => {
        assert.ok(error instanceof AuthRequestError)
        assert.equal(error.status, 429)
        assert.equal(error.message, '잠시 후 인증 코드를 다시 요청해 주세요.')
        assert.equal(error.retryAfterMs, 12_000)
        return true
      },
    )
  })

  it('가입 오류의 백엔드 메시지를 그대로 전달한다', async () => {
    globalThis.fetch = async () => Response.json(
      { message: '인증 코드가 올바르지 않습니다.' },
      { status: 400 },
    )

    await assert.rejects(
      authApi.signup('사용자', 'user@example.com', 'password123', '000000'),
      (error) => {
        assert.ok(error instanceof AuthRequestError)
        assert.equal(error.status, 400)
        assert.equal(error.message, '인증 코드가 올바르지 않습니다.')
        return true
      },
    )
  })
})

describe('약관 동의 버전 전송', () => {
  it('비밀번호 변경은 온보딩 동의가 있을 때만 약관 버전을 함께 보낸다', async () => {
    const bodies = []
    globalThis.fetch = async (_url, init) => {
      bodies.push(JSON.parse(init.body))
      return new Response(null, { status: 204 })
    }
    await authApi.changePassword('token', 'old-password', 'new-password-1')
    await authApi.changePassword('token', 'old-password', 'new-password-1', true)
    assert.deepEqual(bodies[0], { currentPassword: 'old-password', newPassword: 'new-password-1' })
    assert.deepEqual(bodies[1], { currentPassword: 'old-password', newPassword: 'new-password-1', ...LEGAL_VERSIONS })
  })
})
