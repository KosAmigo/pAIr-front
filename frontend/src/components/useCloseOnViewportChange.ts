import { useEffect } from 'react'

/** 스크롤·창 크기 변경으로 자리가 어긋나면 닫는다 */
export function useCloseOnViewportChange(active: boolean, close: () => void) {
  useEffect(() => {
    if (!active) return
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [active, close])
}
