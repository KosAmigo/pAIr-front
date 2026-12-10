// 입장 링크(?invite=토큰)의 토큰 보관. 토큰이 주소에 남으면 공용 PC 의 브라우저 기록만으로 입장 정보를 볼 수 있으므로,
// 입장 화면이 토큰을 읽는 즉시 주소에서 지우고 이 탭(sessionStorage)에만 둔다. 탭을 닫으면 사라지고, 시험이 끝나면 지운다.
// 새로고침해도 같은 탭에서는 저장된 토큰으로 입장이 이어진다.

type TabStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const KEY = 'pair:entry-invite'
const PARAM = 'invite'

function tabStore(): TabStore | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null
  }
}

/** 주소의 토큰을 우선하고(저장해 둔다), 없으면 이 탭에 저장된 토큰을 돌려준다 */
export function resolveEntryInvite(search: string, store: TabStore | null = tabStore()): string | null {
  const fromUrl = new URLSearchParams(search).get(PARAM)
  try {
    if (fromUrl) {
      store?.setItem(KEY, fromUrl) // NOSONAR: 탭 저장소(sessionStorage)에 초대 토큰 문자열만 둔다
      return fromUrl
    }
    return store?.getItem(KEY) ?? null
  } catch {
    return fromUrl
  }
}

export function clearEntryInvite(store: TabStore | null = tabStore()) {
  try {
    store?.removeItem(KEY)
  } catch {
    /* 무시 */
  }
}

/** 토큰만 뺀 주소. 주소에 토큰이 없으면 null (바꿀 것이 없다) */
export function entryUrlWithoutInvite(pathname: string, search: string, hash: string): string | null {
  const params = new URLSearchParams(search)
  if (!params.has(PARAM)) return null
  params.delete(PARAM)
  const rest = params.toString()
  return `${pathname}${rest ? `?${rest}` : ''}${hash}`
}
