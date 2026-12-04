import { useEffect, useRef, useState } from 'react'
import { api, type CompileDiagnostic } from '../../api'
import { liveTarget } from '../../lib/liveDiagnostics'

export function useLiveDiagnostics(sessionId: string, stage: 'solve' | 'followup', contents: Record<string, string>, enabled = true) {
  const [liveDiagnostics, setLiveDiagnostics] = useState<CompileDiagnostic[] | null>(null)
  const diagnosticsSeq = useRef(0)

  useEffect(() => {
    if (stage !== 'solve' || !enabled) return
    const target = liveTarget(contents)
    if (!target) return
    const seq = ++diagnosticsSeq.current
    const id = setTimeout(() => {
      api
        .diagnostics(sessionId, target.files)
        .then((r) => {
          if (r && seq === diagnosticsSeq.current) setLiveDiagnostics(r.diagnostics)
        })
        .catch(() => {
          // 분석이 바쁘거나 실패하면 이전 밑줄을 그대로 둔다. 빌드 버튼의 결과가 기준이다
        })
    }, target.delayMs)
    return () => clearTimeout(id)
  }, [contents, stage, sessionId, enabled])

  return liveDiagnostics
}
