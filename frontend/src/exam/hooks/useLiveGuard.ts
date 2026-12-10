import { useCallback, useEffect, useRef, useState } from 'react'
import type { NavigateFunction } from 'react-router-dom'
import type { AttemptView } from '../../api'
import { useAntiCheating } from '../../anti-cheating'
import { PasteDetector } from '../../anti-cheating/core/PasteDetector.ts'
import type { Violation } from '../../anti-cheating/core/types.ts'
import { toBrowserViolation } from '../../proctor/core/events.ts'
import { proctorApi } from '../../proctor/api/proctorApi.ts'
import { camHub } from '../../proctor/camHub.ts'
import { secondsLeft, type LiveExam } from '../../proctor/liveExam.ts'
import { HEARTBEAT_MS } from '../constants'
import { endLiveProctoring } from '../endLiveProctoring'
import { SAVE_WAIT_MS, waitAtMost } from '../waitAtMost'

export function useLiveGuard({
  sessionId,
  live,
  view,
  navigate,
  flushSave,
}: {
  sessionId: string
  live: LiveExam | null
  view: AttemptView | null
  navigate: NavigateFunction
  /** 시간이 끝났을 때 저장 안 된 파일을 서버에 보낸다 */
  flushSave?: () => Promise<unknown>
}) {
  const watching = Boolean(live && view && (view.attempt.status === 'SOLVING' || view.attempt.status === 'FOLLOWUP'))
  const forwardViolation = useCallback(
    (v: Violation) => {
      const first = v.signals[0]?.type
      if (!live?.proctoring || !first) return
      const viaShortcut = first === 'KEY_SHORTCUT'
      const type = viaShortcut ? 'WINDOW_BLUR' : first
      camHub.recordBrowser(
        toBrowserViolation(type, v.occurredAt, live.serverOffsetMs, {
          signals: v.signals.length,
          ...(viaShortcut ? { via: 'shortcut' } : {}),
        }),
      )
    },
    [live],
  )
  // 서버 추론을 끈 회차는 카메라 패널(CamMonitor)이 없으므로 새로 고침 뒤에도 브라우저 이벤트를 보낼 연결을 여기서 연다
  const browserOnlyInvite = live?.proctoring && !live.serverVision ? live.invite : null
  useEffect(() => {
    if (browserOnlyInvite) camHub.connect(browserOnlyInvite, { browserOnly: true })
  }, [browserOnlyInvite])
  const antiCheating = useAntiCheating({ sessionId, active: watching && Boolean(live?.proctoring), onViolation: forwardViolation })
  // 실전 시험은 전체 화면에서만 푼다. 전체 화면이어야 Alt+Tab·Win 키를 브라우저가 붙잡을 수 있다 (Keyboard Lock)
  const [fullscreen, setFullscreen] = useState(() => typeof document !== 'undefined' && Boolean(document.fullscreenElement))
  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  const [linkExpired, setLinkExpired] = useState(false)
  const liveInvite = live?.invite
  useEffect(() => {
    if (!liveInvite || !watching) return
    let alive = true
    const beat = () =>
      proctorApi.heartbeat(liveInvite).then(
        (r) => alive && r.expired && setLinkExpired(true),
        () => undefined, // 신호가 안 가는 동안은 서버가 알아서 끊김으로 본다. 다음 신호에서 다시 보낸다
      )
    void beat()
    const id = window.setInterval(beat, HEARTBEAT_MS)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [liveInvite, watching])
  const needFullscreen = watching && Boolean(live?.proctoring) && !fullscreen

  useEffect(() => {
    if (!watching || !live?.proctoring) return
    const detector = new PasteDetector((p) =>
      camHub.recordBrowser(
        toBrowserViolation('PASTE', p.occurredAt, live.serverOffsetMs, { chars: p.chars, lines: p.lines, target: p.target }),
      ),
    )
    detector.start()
    return () => detector.stop()
  }, [watching, live])

  // 후속 질문 단계에서는 경과 타이머가 멈추므로 실전만 1초마다 다시 그려 남은 시간을 갱신한다
  const [, setLiveTick] = useState(0)
  useEffect(() => {
    if (!live) return
    const id = window.setInterval(() => setLiveTick((t) => t + 1), 1000)
    return () => window.clearInterval(id)
  }, [live])
  const liveLeft = live ? secondsLeft(live) : null
  const liveOver = liveLeft !== null && liveLeft <= 0
  const finishAntiCheating = antiCheating.finish
  const ended = useRef(false)
  const flushRef = useRef(flushSave)
  useEffect(() => {
    flushRef.current = flushSave
  })
  useEffect(() => {
    if (!liveOver || ended.current) return
    ended.current = true
    void finishAntiCheating()
    // 마지막 저장을 최대 3초 기다린 뒤 넘어간다(서버는 종료 뒤 10초까지 저장을 받는다)
    const saved = waitAtMost(
      Promise.resolve().then(() => flushRef.current?.()),
      SAVE_WAIT_MS,
    )
    void saved.then(() => endLiveProctoring()).finally(() => navigate(`/exam/${sessionId}/submitted`, { replace: true }))
  }, [liveOver, sessionId, navigate, finishAntiCheating])

  return { antiCheating, linkExpired, needFullscreen, liveLeft }
}
