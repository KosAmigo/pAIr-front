import { useEffect, useState, type MutableRefObject } from 'react'
import type { NavigateFunction } from 'react-router-dom'
import { api, type ApiError, type AttemptView, type Material, type Turn } from '../../api'
import { loadDraft } from '../../lib/draftStore'
import { inviteForAttempt } from '../../proctor/liveExam.ts'
import type { PreviewSource } from '../usePreviewSource'

/** 처음 불러온 값을 넘겨받을 쪽(편집기·채팅)의 상태 변경 함수. 세터는 렌더마다 같으므로 ref 로 건네 effect 의존성을 늘리지 않는다 */
export type LoadSinks = {
  setTurns: (t: Turn[]) => void
  setContents: (c: Record<string, string>) => void
  setDirty: (d: Set<string>) => void
  setOpen: (o: string[]) => void
  setActive: (a: string) => void
}

export function useExamLoader(
  sessionId: string,
  navigate: NavigateFunction,
  sinks: MutableRefObject<LoadSinks | null>,
  preview?: PreviewSource,
) {
  const [view, setView] = useState<AttemptView | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [stage, setStage] = useState<'solve' | 'followup'>('solve')
  const [elapsed, setElapsed] = useState(0)
  const [materials, setMaterials] = useState<Material[]>([])

  // 미리보기는 서버 없이 받은 값을 그대로 쓴다. effect 가 아니라 렌더 중에 맞춘다(바뀔 때만).
  const [seenPreview, setSeenPreview] = useState<PreviewSource | undefined>(undefined)
  if (preview !== seenPreview) {
    setSeenPreview(preview)
    if (preview) {
      setView(preview.view)
      setMaterials(preview.materials)
    }
  }

  useEffect(() => {
    if (preview) {
      const first = preview.view.files.includes(preview.view.task.openFile) ? preview.view.task.openFile : preview.view.files[0]
      sinks.current?.setTurns([])
      sinks.current?.setContents(preview.contents)
      if (first) {
        sinks.current?.setOpen([first])
        sinks.current?.setActive(first)
      }
      return
    }
    let alive = true
    api
      .attempt(sessionId)
      .then(async (v) => {
        if (!alive) return
        if (v.attempt.status === 'SCORING' || v.attempt.status === 'DONE' || v.attempt.status === 'ERROR') {
          // 실전 응시는 리포트를 보여 주지 않는다 (기획: 실전은 리포트·복기 차단)
          navigate(inviteForAttempt(sessionId) ? `/exam/${sessionId}/submitted` : `/report/${sessionId}`, { replace: true })
          return
        }
        // 서버에 저장하지 못한 채 닫힌 내용이 브라우저에 남아 있으면 이어 쓴다(setView 로 보관 effect 가 돌기 전에 읽는다)
        const draft = loadDraft(localStorage, sessionId)
        setView(v)
        // 자료 목록은 없어도 풀이는 된다(개발 과제는 PDF 가 없다)
        api
          .materials(sessionId)
          .then((m) => alive && setMaterials(m))
          .catch(() => undefined)
        sinks.current?.setTurns(v.turns)
        setElapsed(v.elapsedSeconds)
        setStage(v.attempt.status === 'FOLLOWUP' ? 'followup' : 'solve')
        const first = v.files.includes(v.task.openFile) ? v.task.openFile : v.files[0]
        const c = await api.file(sessionId, first)
        if (!alive) return
        sinks.current?.setContents({ [first]: c.content, ...draft })
        sinks.current?.setDirty(new Set(Object.keys(draft)))
        sinks.current?.setOpen([first])
        sinks.current?.setActive(first)
      })
      .catch((e: ApiError) => setLoadError(e.message))
    return () => {
      alive = false
    }
  }, [sessionId, navigate, sinks, preview])

  // 타이머. 실전은 회차 종료 시각으로 따로 센다(useLiveGuard). 자가진단은 화면이 보일 때만 흐르고,
  // 보이는 동안 30초마다(그리고 다시 보일 때) 서버에 신호를 보내 서버가 센 시간으로 맞춘다. 서버는 신호가 90초 넘게 끊긴 동안은
  // 자리를 비운 것으로 보고 세지 않는다(이어 풀기에서 남은 시간이 음수가 되던 문제).
  const live = !!inviteForAttempt(sessionId)
  useEffect(() => {
    if (!view || stage !== 'solve' || preview) return
    const visible = () => typeof document === 'undefined' || document.visibilityState === 'visible'
    const sync = () => {
      if (live || !visible()) return
      api
        .active(sessionId)
        .then((r) => setElapsed(r.elapsedSeconds))
        .catch(() => undefined)
    }
    const tick = setInterval(() => {
      if (live || visible()) setElapsed((s) => s + 1)
    }, 1000)
    const ping = setInterval(sync, 30_000)
    document.addEventListener('visibilitychange', sync)
    return () => {
      clearInterval(tick)
      clearInterval(ping)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [view, stage, live, sessionId, preview])

  return { view, setView, loadError, stage, setStage, elapsed, materials }
}
