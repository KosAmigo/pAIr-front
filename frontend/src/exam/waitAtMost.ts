/** 시간 종료 때 진행 중인 저장을 기다리는 최대 시간(ms). 서버는 종료 뒤 10초까지 저장을 받는다 */
export const SAVE_WAIT_MS = 3000

/** work 가 끝나거나 ms 가 지나면(먼저 오는 쪽) 돌아온다. work 가 실패해도 기다림은 끝난다 */
export function waitAtMost(work: Promise<unknown>, ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms)
    const done = () => {
      clearTimeout(timer)
      resolve()
    }
    work.then(done, done)
  })
}
