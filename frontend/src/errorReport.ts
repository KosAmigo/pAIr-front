// 브라우저에서 처리하지 못한 오류를 우리 서버(POST /api/client-errors)로 보낸다.
// Sentry 같은 외부 수집 서비스를 쓰지 않는다: 오류 정보를 국외로 보내지 않고, 백엔드 로그(요청 ID)·지표·Slack 경보로 바로 이어진다.
// 보내는 것: 종류, 메시지, 스택 앞부분, 화면 경로(주소의 ? 와 # 뒤는 뺀다: 초대 토큰 같은 비밀), 불러온 스크립트 경로, 브라우저 문자열.
// 보내지 않는 것: 로그인 정보, 입력한 내용, 쿠키.

export type ReportKind = 'error' | 'unhandledrejection' | 'react'

export type ErrorReport = {
  kind: ReportKind
  message: string
  stack?: string
  page: string
  script?: string
  userAgent: string
}

export type ReportContext = { href: string; userAgent: string; script?: string }

/** 서버가 받는 길이(ClientErrorRequest)와 같다. 넘으면 400 이라 보내기 전에 자른다 */
const LIMITS = { message: 500, stack: 4000, page: 300, script: 300, userAgent: 200 }
/** 한 화면(페이지 로드)에서 보낼 수 있는 오류 수. 폭주해도 서버를 두드리지 않게 */
export const MAX_REPORTS_PER_PAGE = 10

const NOISE_MESSAGE = [
  /ResizeObserver loop/i,
  /^Script error\.?$/i, // 다른 출처 스크립트의 오류는 내용이 가려져 알 수 있는 것이 없다
  /Failed to fetch|NetworkError when attempting to fetch|^Load failed$|aborted|AbortError/i, // 네트워크가 끊겼거나 요청을 취소한 것
  /dynamically imported module|Importing a module script failed|Unable to preload CSS/i, // 배포 직후 지워진 청크: chunkReload 가 처리한다
]
const EXTENSION_FILE = /(chrome|moz|safari|edge)-extension:\/\//i

/** 주소에서 경로만: 호스트, ?질의, #조각을 지운다. 값이 없으면 빈 문자열 */
export function stripUrl(url: string | null | undefined): string {
  if (!url) return ''
  let s = url.trim()
  const scheme = s.indexOf('://')
  if (scheme >= 0) {
    const slash = s.indexOf('/', scheme + 3)
    s = slash < 0 ? '/' : s.slice(slash)
  }
  const cut = [s.indexOf('?'), s.indexOf('#')].filter((i) => i >= 0)
  return cut.length ? s.slice(0, Math.min(...cut)) : s
}

/** 보내 봐야 도움이 안 되는 오류: 브라우저 확장 프로그램, 네트워크 끊김, 배포 직후 청크 실패 등 */
export function isNoise(message: string, stack?: string): boolean {
  if (stack && EXTENSION_FILE.test(stack)) return true
  return NOISE_MESSAGE.some((re) => re.test(message))
}

/** 던져진 값(Error, 문자열, 객체)에서 메시지와 스택을 꺼낸다 */
export function describe(error: unknown): { message: string; stack?: string } {
  if (error instanceof Error) return { message: error.message || error.name, stack: error.stack }
  if (typeof error === 'string') return { message: error }
  if (error && typeof error === 'object') {
    const o = error as { message?: unknown; stack?: unknown }
    if (typeof o.message === 'string') return { message: o.message, stack: typeof o.stack === 'string' ? o.stack : undefined }
    try {
      return { message: JSON.stringify(error) }
    } catch {
      return { message: '(알 수 없는 오류)' }
    }
  }
  return { message: String(error) }
}

function cut(s: string | undefined, max: number): string | undefined {
  if (!s) return undefined
  return s.length > max ? s.slice(0, max) : s
}

export function buildReport(kind: ReportKind, error: unknown, ctx: ReportContext, extraStack?: string): ErrorReport {
  const d = describe(error)
  const stack = [d.stack, extraStack].filter(Boolean).join('\n')
  return {
    kind,
    message: cut(d.message.trim(), LIMITS.message) || '(메시지 없음)',
    stack: cut(stack || undefined, LIMITS.stack),
    page: cut(stripUrl(ctx.href), LIMITS.page) || '/',
    script: cut(stripUrl(ctx.script) || undefined, LIMITS.script),
    userAgent: cut(ctx.userAgent, LIMITS.userAgent) ?? '',
  }
}

/**
 * 같은 오류는 한 번만(종류 + 메시지 + 스택 첫 줄), 한 화면에서 max 건까지만 send 로 넘긴다. 잡음은 넘기지 않는다.
 * send 가 던져도 앱이 멈추지 않게 삼킨다(오류 보고가 또 오류를 만들면 안 된다). 넘겼으면 true.
 */
export function createReporter(send: (r: ErrorReport) => void, context: () => ReportContext, max = MAX_REPORTS_PER_PAGE) {
  const seen = new Set<string>()
  return (kind: ReportKind, error: unknown, extraStack?: string): boolean => {
    try {
      const d = describe(error)
      if (isNoise(d.message, d.stack)) return false
      const key = `${kind}|${d.message}|${(d.stack ?? '').split('\n')[1] ?? ''}`
      if (seen.has(key) || seen.size >= max) return false
      seen.add(key)
      send(buildReport(kind, error, context(), extraStack))
      return true
    } catch {
      return false
    }
  }
}

function sendToServer(report: ErrorReport): void {
  // keepalive: 페이지를 떠나는 중에도 보내진다. 응답은 보지 않고, 실패해도 조용히 넘어간다
  void fetch('/api/client-errors', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(report),
    keepalive: true,
  }).catch(() => undefined)
}

let report: ReturnType<typeof createReporter> | null = null

function reporter() {
  report ??= createReporter(sendToServer, () => ({ href: window.location.href, userAgent: navigator.userAgent }))
  return report
}

/** 처리하지 못한 오류(error)와 처리하지 못한 Promise 거부(unhandledrejection)를 잡아 보고한다. 앱 시작 때 한 번 부른다 */
export function installErrorReporting(): void {
  if (typeof window === 'undefined') return
  window.addEventListener('error', (e: ErrorEvent) => {
    // 리소스(이미지·스크립트) 로드 실패는 error 이벤트에 error 객체가 없다. 메시지만 있는 경우도 같이 처리한다
    const filename = e.filename || undefined
    reporter()('error', e.error ?? e.message, filename ? `at ${stripUrl(filename)}:${e.lineno}:${e.colno}` : undefined)
  })
  window.addEventListener('unhandledrejection', (e: PromiseRejectionEvent) => {
    reporter()('unhandledrejection', e.reason)
  })
}

/** 오류 경계(AppErrorBoundary)가 화면 오류를 잡았을 때 부른다. componentStack 은 어느 컴포넌트에서 났는지 */
export function reportReactError(error: Error, componentStack?: string | null): void {
  if (typeof window === 'undefined') return
  reporter()('react', error, componentStack ? `--- 컴포넌트 ---${componentStack}` : undefined)
}
