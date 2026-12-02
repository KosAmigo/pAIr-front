import { useSyncExternalStore } from 'react'

const QUERY = '(orientation: landscape)'

function subscribe(onChange: () => void): () => void {
  const mq = window.matchMedia(QUERY)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

/** 화면이 가로(너비 > 높이)인지. 휴대폰을 돌리면 따라 바뀐다 */
export function useLandscape(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  )
}
