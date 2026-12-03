/** 저장이 실패했을 때 다시 시도하기까지 기다리는 시간(ms): 1, 2, 4초 */
export const RETRY_DELAYS = [1000, 2000, 4000]

/** 연결이 안 되거나(status 없음) 서버 오류(5xx)·너무 잦은 요청(429)만 다시 시도한다. 400·403 같은 거절은 다시 해도 같다 */
export function isRetryable(e: unknown): boolean {
  const status = (e as { status?: number }).status
  return status === undefined || status >= 500 || status === 429
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  delays: number[] = RETRY_DELAYS,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn()
    } catch (e) {
      if (i >= delays.length || !isRetryable(e)) throw e
      await sleep(delays[i])
    }
  }
}
