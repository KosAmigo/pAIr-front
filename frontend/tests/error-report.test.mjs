import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import {
  MAX_REPORTS_PER_PAGE,
  buildReport,
  createReporter,
  describe as describeError,
  installErrorReporting,
  isNoise,
  reportReactError,
  stripUrl,
} from '../src/errorReport.ts'

const ctx = () => ({ href: 'https://kosamigo.duckdns.org/exam/7?invite=SECRET#x', userAgent: 'Chrome/130' })

describe('stripUrl', () => {
  it('호스트, 질의, 조각을 지우고 경로만 남긴다 (주소 뒤에 초대 토큰 같은 비밀이 붙을 수 있다)', () => {
    assert.equal(stripUrl('https://kosamigo.duckdns.org/entry?invite=SECRET#x'), '/entry')
    assert.equal(stripUrl('/exam/9?token=SECRET'), '/exam/9')
    assert.equal(stripUrl('https://kosamigo.duckdns.org'), '/')
    assert.equal(stripUrl('/a/b#frag'), '/a/b')
    assert.equal(stripUrl(''), '')
    assert.equal(stripUrl(undefined), '')
  })
})

describe('isNoise', () => {
  it('확장 프로그램, 네트워크 끊김, 배포 직후 청크 실패, ResizeObserver 는 보내지 않는다', () => {
    assert.equal(isNoise('ResizeObserver loop completed with undelivered notifications.'), true)
    assert.equal(isNoise('Script error.'), true)
    assert.equal(isNoise('TypeError: Failed to fetch'), true)
    assert.equal(isNoise('Failed to fetch dynamically imported module: https://x/assets/a.js'), true)
    assert.equal(isNoise('boom', 'Error: boom\n at x (chrome-extension://abc/content.js:1:1)'), true)
  })

  it('우리 코드 오류는 잡음이 아니다', () => {
    assert.equal(isNoise('Cannot read properties of undefined (reading id)', 'TypeError\n at f (https://x/assets/index-abc.js:1:1)'), false)
    assert.equal(isNoise('결제 위젯 오류'), false)
  })
})

describe('describe / buildReport', () => {
  it('Error, 문자열, 객체, 그 밖의 값에서 메시지를 꺼낸다', () => {
    assert.equal(describeError(new Error('a')).message, 'a')
    assert.equal(describeError('b').message, 'b')
    assert.equal(describeError({ message: 'c' }).message, 'c')
    assert.equal(describeError({ code: 1 }).message, '{"code":1}')
    assert.equal(describeError(undefined).message, 'undefined')
  })

  it('길이를 서버 한도로 자르고, 주소는 경로만, 메시지가 비면 자리 문구', () => {
    const r = buildReport('error', new Error('x'.repeat(900)), ctx())
    assert.equal(r.message.length, 500)
    assert.equal(r.page, '/exam/7')
    assert.ok(!JSON.stringify(r).includes('SECRET'))
    assert.equal(buildReport('error', new Error(''), ctx()).message, 'Error')
    assert.equal(buildReport('error', '   ', ctx()).message, '(메시지 없음)')
    const long = new Error('s')
    long.stack = 'y'.repeat(9000)
    assert.equal(buildReport('react', long, ctx()).stack.length, 4000)
  })

  it('컴포넌트 스택은 스택 뒤에 붙는다', () => {
    const e = new Error('r')
    e.stack = 'Error: r\n at a'
    const r = buildReport('react', e, ctx(), '--- 컴포넌트 ---\n at Foo')
    assert.ok(r.stack.startsWith('Error: r') && r.stack.endsWith('at Foo'))
  })
})

describe('createReporter', () => {
  const real = () => {
    const e = new Error('Cannot read properties of undefined')
    e.stack = 'TypeError: Cannot read\n at f (https://x/assets/index-abc.js:1:1)'
    return e
  }

  it('같은 오류는 한 번만 보낸다', () => {
    const sent = []
    const report = createReporter((r) => sent.push(r), ctx)
    assert.equal(report('error', real()), true)
    assert.equal(report('error', real()), false)
    assert.equal(sent.length, 1)
    // 종류가 다르면 다른 오류다
    assert.equal(report('react', real()), true)
    assert.equal(sent.length, 2)
  })

  it('잡음은 보내지 않는다', () => {
    const sent = []
    const report = createReporter((r) => sent.push(r), ctx)
    assert.equal(report('unhandledrejection', new TypeError('Failed to fetch')), false)
    assert.equal(sent.length, 0)
  })

  it(`한 화면에서 ${MAX_REPORTS_PER_PAGE}건까지만 보낸다`, () => {
    const sent = []
    const report = createReporter((r) => sent.push(r), ctx)
    for (let i = 0; i < 25; i++) report('error', new Error(`다른 오류 ${i}`))
    assert.equal(sent.length, MAX_REPORTS_PER_PAGE)
  })

  it('보내다 던져도 앱이 멈추지 않는다', () => {
    const report = createReporter(() => {
      throw new Error('전송 실패')
    }, ctx)
    assert.equal(report('error', real()), false)
  })
})

describe('installErrorReporting', () => {
  const globals = { window: globalThis.window, navigator: globalThis.navigator, fetch: globalThis.fetch }
  afterEach(() => {
    globalThis.window = globals.window
    Object.defineProperty(globalThis, 'navigator', { value: globals.navigator, configurable: true })
    globalThis.fetch = globals.fetch
  })

  it('error 와 unhandledrejection 을 잡아 /api/client-errors 로 한 번씩 보낸다', async () => {
    const handlers = {}
    globalThis.window = {
      location: { href: 'https://kosamigo.duckdns.org/exam/3?invite=SECRET' },
      addEventListener: (name, fn) => {
        handlers[name] = fn
      },
    }
    Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'TestBrowser/1' }, configurable: true })
    const posts = []
    globalThis.fetch = async (url, init) => {
      posts.push({ url, init })
      return new Response(null, { status: 204 })
    }

    installErrorReporting()
    const err = new Error('화면에서 터짐')
    err.stack = 'Error: 화면에서 터짐\n at g (https://x/assets/index-abc.js:2:2)'
    handlers.error({ error: err, message: err.message, filename: 'https://x/assets/index-abc.js', lineno: 2, colno: 2 })
    handlers.unhandledrejection({ reason: new Error('약속이 거부됨') })
    handlers.error({ error: err, message: err.message }) // 같은 오류는 한 번만

    assert.equal(posts.length, 2)
    assert.equal(posts[0].url, '/api/client-errors')
    assert.equal(posts[0].init.method, 'POST')
    assert.equal(posts[0].init.keepalive, true)
    const first = JSON.parse(posts[0].init.body)
    assert.equal(first.kind, 'error')
    assert.equal(first.page, '/exam/3')
    assert.equal(first.userAgent, 'TestBrowser/1')
    assert.ok(first.stack.includes('/assets/index-abc.js'))
    assert.ok(!posts[0].init.body.includes('SECRET'))
    assert.equal(JSON.parse(posts[1].init.body).kind, 'unhandledrejection')
    // 인증 헤더나 쿠키 설정은 붙이지 않는다
    assert.deepEqual(Object.keys(posts[0].init.headers), ['Content-Type'])
  })

  it('화면 오류(react)는 컴포넌트 스택과 함께 보낸다', () => {
    globalThis.window = { location: { href: 'https://kosamigo.duckdns.org/tasks' }, addEventListener: () => {} }
    Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'TestBrowser/1' }, configurable: true })
    const posts = []
    globalThis.fetch = async (url, init) => {
      posts.push(JSON.parse(init.body))
      return new Response(null, { status: 204 })
    }

    const err = new Error('렌더 중 오류 (react 시험)')
    err.stack = 'Error: 렌더 중 오류\n at Card'
    reportReactError(err, '\n    at Card\n    at App')
    assert.equal(posts.length, 1)
    assert.equal(posts[0].kind, 'react')
    assert.ok(posts[0].stack.includes('--- 컴포넌트 ---') && posts[0].stack.includes('at App'))
  })
})
