// 플랫폼별 키 판정. Mac 은 Cmd(metaKey)가 Windows 의 Ctrl 자리다.

type NavLike = { platform?: string; userAgent?: string; userAgentData?: { platform?: string } }

/** Mac 계열(macOS, iPadOS 의 데스크톱 모드 포함)인가. userAgentData → platform → userAgent 순서로 본다 */
export function isMacPlatform(nav: NavLike | undefined = typeof navigator === 'undefined' ? undefined : (navigator as NavLike)): boolean {
  if (!nav) return false
  const p = nav.userAgentData?.platform || nav.platform || ''
  if (p) return /mac|iphone|ipad|ipod/i.test(p)
  return /mac os|macintosh|iphone|ipad/i.test(nav.userAgent ?? '')
}

/** 화면에 보여 줄 보내기 단축키 글자 */
export function sendKeyLabel(mac: boolean): { short: string; long: string } {
  return mac ? { short: '⌘+Enter', long: '⌘+Enter' } : { short: 'Ctrl+Enter', long: 'Ctrl+Enter' }
}
