import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { NEW_VERSION_EVENT } from '../chunkReload'
import { Button } from './ui'

/** 응시 화면처럼 자동 새로고침하면 입력을 잃는 곳에서, 새 버전이 나왔음을 알리고 사용자가 직접 새로고침하게 한다 */
export function NewVersionBanner() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const on = () => setShow(true)
    window.addEventListener(NEW_VERSION_EVENT, on)
    return () => window.removeEventListener(NEW_VERSION_EVENT, on)
  }, [])
  if (!show) return null
  return (
    <div
      role="status"
      className="fixed inset-x-0 top-3 z-[1000] mx-auto flex w-fit max-w-[calc(100vw-24px)] items-center gap-3 rounded-lg border border-line bg-panel px-4 py-2.5 shadow-lg"
    >
      <p className="text-[14px] text-text">새 버전이 있습니다. 진행 중인 작업을 마친 뒤 새로고침해 주세요.</p>
      <Button size="sm" variant="primary" onClick={() => window.location.reload()}>
        <RefreshCw size={14} aria-hidden /> 새로고침
      </Button>
    </div>
  )
}
