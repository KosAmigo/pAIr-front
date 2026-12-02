import { useEffect, useRef } from 'react'
import '@fontsource/vt323'
import '@fontsource/jetbrains-mono/700.css'
import './flowScene.css'
import { PAIR_FLOW_VIEWBOX, mountPairFlow } from './pairFlowScene'

export default function FlowScene({ className }: { className?: string }) {
  const ref = useRef<SVGSVGElement>(null)

  useEffect(() => {
    const svg = ref.current
    if (!svg) return
    const { stop } = mountPairFlow(svg)
    return () => {
      stop()
      svg.replaceChildren()
    }
  }, [])

  return (
    <svg
      ref={ref}
      viewBox={PAIR_FLOW_VIEWBOX}
      role="img"
      aria-label="pAIr 인프라 데이터 흐름 그림: 응시자 요청이 백엔드를 거쳐 코드 실행, AI 채점, 알림, 감독으로 흐릅니다"
      className={`flow-scene ${className ?? ''}`}
    />
  )
}
