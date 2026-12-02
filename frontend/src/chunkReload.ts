// 배포 직후 열어 둔 탭에서 화면을 이동하면, 이미 지워진 이전 빌드의 청크를 불러오다 실패한다(vite:preloadError).
// 그대로 두면 화면이 빈 채로 남으므로: 일반 화면은 한 번만 자동 새로고침, 응시 화면은 입력 손실을 막으려고 안내 배너만 띄운다.

/** 직전 자동 새로고침 후 이 시간 안에 또 실패하면 반복하지 않는다 (무한 새로고침 방지) */
export const AUTO_RELOAD_COOLDOWN_MS = 60_000
export const RELOAD_STORAGE_KEY = 'pair:chunk-reload-at'
/** 새 버전 안내 배너를 띄우라는 신호 (NewVersionBanner 가 듣는다) */
export const NEW_VERSION_EVENT = 'pair:new-version'

const LIVE_PATH = /^\/(exam\/[^/]+\/?$|practice(\/|$)|proctor(\/|$))/

/** 새로고침하면 입력·진행 상태를 잃을 수 있는 경로: 응시(/exam/:id)·연습·휴대폰 캠, 입력 중인 /exam/new 도 같이 막는다 */
export function isLiveExamPath(pathname: string): boolean {
  return LIVE_PATH.test(pathname)
}

export function shouldAutoReload(i: { pathname: string; now: number; lastReloadAt: number | null }): boolean {
  if (isLiveExamPath(i.pathname)) return false
  if (i.lastReloadAt === null) return true
  // 기록이 깨졌거나 미래 시각이면 반복을 막는 쪽으로 판단한다
  if (!Number.isFinite(i.lastReloadAt) || i.lastReloadAt > i.now) return false
  return i.now - i.lastReloadAt >= AUTO_RELOAD_COOLDOWN_MS
}

function readLastReloadAt(): number | null {
  try {
    const raw = sessionStorage.getItem(RELOAD_STORAGE_KEY)
    return raw === null ? null : Number(raw)
  } catch {
    return null
  }
}

function rememberReload(now: number): void {
  try {
    sessionStorage.setItem(RELOAD_STORAGE_KEY, String(now))
  } catch {
    // 저장소를 못 쓰면 기록 없이 진행한다. 새로고침 후에도 실패하면 오류 경계가 안내 화면을 띄운다
  }
}

/** main.tsx 에서 한 번 부른다. 지울 필요가 없는 앱 수명 리스너 */
export function installPreloadErrorHandler(): void {
  window.addEventListener('vite:preloadError', () => {
    const now = Date.now()
    if (shouldAutoReload({ pathname: window.location.pathname, now, lastReloadAt: readLastReloadAt() })) {
      rememberReload(now)
      window.location.reload()
      return
    }
    window.dispatchEvent(new Event(NEW_VERSION_EVENT))
  })
}
