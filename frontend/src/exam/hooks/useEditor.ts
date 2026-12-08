import { useCallback, useEffect, useRef, useState } from 'react'
import { api, type ApiError, type AttemptView, type Material } from '../../api'
import { saveDraft } from '../../lib/draftStore'
import { isRetryable, withRetry } from '../../lib/saveRetry'

export function useEditor({
  sessionId,
  view,
  stage,
  pdfInfo,
  setActionError,
  flash,
  preview = false,
}: {
  sessionId: string
  view: AttemptView | null
  stage: 'solve' | 'followup'
  pdfInfo: Record<string, Material>
  setActionError: (msg: string | null) => void
  flash: (msg: string) => void
  preview?: boolean
}) {
  const [contents, setContents] = useState<Record<string, string>>({})
  const [dirty, setDirty] = useState<Set<string>>(new Set())
  // 서버에 저장하지 못한 채 다시 시도 중이면 true. 연결 문제·서버 오류일 때만 켠다
  const [saveFailed, setSaveFailed] = useState(false)
  const [open, setOpen] = useState<string[]>([])
  const [active, setActive] = useState('')
  const contentsRef = useRef(contents)
  useEffect(() => {
    contentsRef.current = contents
  }, [contents])
  const [reveal, setReveal] = useState<{ path: string; line: number; column: number; nonce: number } | null>(null)

  const saveFiles = useCallback(
    async (paths?: string[]) => {
      if (preview) return 0
      const targets = (paths ?? [...dirty]).filter((p) => dirty.has(p))
      const saved: Record<string, string> = {}
      try {
        for (const p of targets) {
          saved[p] = contents[p] ?? ''
          await withRetry(() => api.save(sessionId, p, saved[p]))
        }
      } catch (e) {
        if (isRetryable(e)) setSaveFailed(true)
        throw e
      }
      if (targets.length) setSaveFailed(false)
      if (targets.length) {
        setDirty((d) => {
          const n = new Set(d)
          targets.forEach((p) => (contentsRef.current[p] ?? '') === saved[p] && n.delete(p))
          return n
        })
      }
      return targets.length
    },
    [dirty, contents, sessionId, preview],
  )

  useEffect(() => {
    if (!dirty.size || stage !== 'solve') return
    // 저장이 막혀 있으면 입력이 없어도 10초마다 다시 시도한다
    const id = setTimeout(
      () => {
        saveFiles().catch((e: ApiError) => setActionError(e.message))
      },
      saveFailed ? 10000 : 2000,
    )
    return () => clearTimeout(id)
  }, [dirty, contents, stage, saveFiles, setActionError, saveFailed])

  // 저장 안 된 내용을 브라우저에도 둔다. 처음 파일을 불러오기 전에는 비어 있어 보관분을 지우지 않게 건너뛴다
  useEffect(() => {
    if (preview || !view || !Object.keys(contents).length) return
    saveDraft(localStorage, sessionId, Object.fromEntries([...dirty].map((p) => [p, contents[p] ?? ''])))
  }, [dirty, contents, sessionId, preview, view])

  const saveOnLeave = useRef<(() => void) | null>(null)
  useEffect(() => {
    saveOnLeave.current = dirty.size && stage === 'solve' ? () => void saveFiles().catch(() => undefined) : null
  })
  useEffect(() => () => saveOnLeave.current?.(), [sessionId])

  const [searching, setSearching] = useState(false)
  const [searchLoading, setSearchLoading] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyF' && (e.ctrlKey || e.metaKey) && !e.altKey) {
        e.preventDefault()
        setSearching(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => {
    if (!searching || !view || preview) return
    const missing = view.files.filter((p) => !(p in contentsRef.current))
    if (!missing.length) return
    setSearchLoading(true)
    void Promise.allSettled(missing.map((p) => api.file(sessionId, p))).then((results) => {
      const got = Object.fromEntries(results.flatMap((r) => (r.status === 'fulfilled' ? [[r.value.path, r.value.content]] : [])))
      setContents((m) => ({ ...got, ...m }))
      setSearchLoading(false)
      if (results.some((r) => r.status === 'rejected')) setActionError('일부 파일을 읽지 못해 검색에서 빠졌습니다.')
    })
  }, [searching, view, sessionId, setActionError, preview])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 's' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        saveFiles()
          .then((n) => flash(n ? '저장했습니다' : '변경 사항이 없습니다'))
          .catch((er: ApiError) => setActionError(er.message))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [saveFiles, flash, setActionError])

  const openFile = async (p: string) => {
    if (!preview && !(p in contents) && !pdfInfo[p]) {
      try {
        const c = await api.file(sessionId, p)
        setContents((m) => ({ ...m, [p]: c.content }))
      } catch (e) {
        setActionError((e as ApiError).message)
        return
      }
    }
    if (!open.includes(p)) setOpen([...open, p])
    setActive(p)
  }
  const closeFile = (p: string) => {
    void saveFiles([p])
    const next = open.filter((f) => f !== p)
    setOpen(next)
    if (active === p) setActive(next[next.length - 1] ?? '')
  }
  /** 탭을 열지 않고 파일 내용만 읽어 둔다(실행 패널의 내 입력·예시 복사용) */
  const loadFile = async (p: string): Promise<string> => {
    if (preview || p in contentsRef.current) return contentsRef.current[p] ?? ''
    const c = await api.file(sessionId, p)
    // 응답을 기다리는 사이 사용자가 이미 고쳤다면 덮어쓰지 않는다
    setContents((m) => (p in m ? m : { ...m, [p]: c.content }))
    return c.content
  }
  const editFile = (p: string, value: string) => {
    setContents((m) => ({ ...m, [p]: value }))
    setDirty((d) => new Set(d).add(p))
  }
  const edit = (value: string) => {
    setContents((m) => ({ ...m, [active]: value }))
    setDirty((d) => new Set(d).add(active))
  }

  return {
    contents,
    setContents,
    dirty,
    setDirty,
    saveFailed,
    open,
    setOpen,
    active,
    setActive,
    reveal,
    setReveal,
    contentsRef,
    saveFiles,
    openFile,
    closeFile,
    edit,
    loadFile,
    editFile,
    searching,
    setSearching,
    searchLoading,
  }
}
