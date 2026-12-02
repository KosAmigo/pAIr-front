import { useCallback, useEffect, useRef, useState } from 'react'
import { api, type ApiError, type AttemptView, type Material } from '../../api'

export function useEditor({
  sessionId, view, stage, pdfInfo, setActionError, flash, preview = false,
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
      for (const p of targets) {
        saved[p] = contents[p] ?? ''
        await api.save(sessionId, p, saved[p])
      }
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
    const id = setTimeout(() => {
      saveFiles().catch((e: ApiError) => setActionError(e.message))
    }, 2000)
    return () => clearTimeout(id)
  }, [dirty, contents, stage, saveFiles, setActionError])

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
  const edit = (value: string) => {
    setContents((m) => ({ ...m, [active]: value }))
    setDirty((d) => new Set(d).add(active))
  }

  return {
    contents, setContents, dirty, setDirty, open, setOpen, active, setActive,
    reveal, setReveal, contentsRef, saveFiles, openFile, closeFile, edit,
    searching, setSearching, searchLoading,
  }
}
