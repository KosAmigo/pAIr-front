// 응시 화면의 과제 PDF 자료 뷰어. 응시자 API(/api/attempts/{id}/materials/file)는 로그인 헤더가 필요해
// fetch → blob URL 로 받아 pdf.js 로 그린다. 한 번에 한 쪽을 캔버스에 그리고 이전/다음 쪽 버튼으로 넘긴다.
// 브라우저 기본 PDF 뷰어(iframe)를 쓰지 않으므로 다운로드·인쇄 버튼이 없다(다만 우클릭 저장 같은 우회까지 막지는 못한다).
// 파일이 바뀌면 부모가 key 로 새로 만든다. pdf.js 는 크므로 이 화면을 열 때만 불러온다.
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, FileWarning, Loader2 } from 'lucide-react'
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import { ApiError, materialBlobUrl } from '../api'
import { IconButton } from './ui'

const loadPdfjs = async () => {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  return pdfjs
}

/** load: 응시 API 대신 다른 곳(미리보기의 관리자 API)에서 받을 때 */
export function AttemptPdf({
  attemptId,
  path,
  load = materialBlobUrl,
}: {
  attemptId: string
  path: string
  load?: (id: string, path: string) => Promise<string>
}) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [width, setWidth] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let alive = true
    let made: string | null = null
    let loading: PDFDocumentLoadingTask | null = null
    load(attemptId, path)
      .then(async (u) => {
        made = u
        const pdfjs = await loadPdfjs()
        if (!alive) return
        loading = pdfjs.getDocument({ url: u })
        const d = await loading.promise
        if (alive) setDoc(d)
      })
      .catch((e: ApiError) => alive && setError(e.message || 'PDF 를 열지 못했어요.'))
    return () => {
      alive = false
      void loading?.destroy()
      if (made) URL.revokeObjectURL(made)
    }
  }, [attemptId, path, load])

  // 화면 폭에 맞춰 그리므로 폭이 바뀌면(패널 크기 조절) 다시 그린다
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    setWidth(el.clientWidth)
    return () => ro.disconnect()
  }, [doc])

  useEffect(() => {
    if (!doc || !canvas.current || width === 0) return
    let task: RenderTask | null = null
    let alive = true
    doc
      .getPage(page)
      .then((p) => {
        if (!alive || !canvas.current) return
        const ratio = window.devicePixelRatio || 1
        const base = p.getViewport({ scale: 1 })
        const viewport = p.getViewport({ scale: (width / base.width) * ratio })
        const el = canvas.current
        el.width = Math.floor(viewport.width)
        el.height = Math.floor(viewport.height)
        el.style.width = `${Math.floor(viewport.width / ratio)}px`
        el.style.height = `${Math.floor(viewport.height / ratio)}px`
        task = p.render({ canvas: el, viewport })
        return task.promise
      })
      .catch((e: { name?: string }) => {
        if (alive && e?.name !== 'RenderingCancelledException') setError('이 쪽을 그리지 못했어요.')
      })
    return () => {
      alive = false
      task?.cancel()
    }
  }, [doc, page, width])

  const total = doc?.numPages ?? 0
  const go = useCallback(
    (n: number) => {
      setPage((cur) => {
        const next = Math.min(Math.max(n, 1), total || 1)
        if (next !== cur) box.current?.scrollTo({ top: 0 })
        return next
      })
    },
    [total],
  )

  if (error) {
    return (
      <div className="flex h-full items-center justify-center gap-2 bg-panel-sunken text-[14px] text-alert" role="alert">
        <FileWarning size={18} aria-hidden /> {error}
      </div>
    )
  }
  if (!doc) {
    return (
      <div className="flex h-full items-center justify-center gap-2 bg-panel-sunken text-[14px] text-text-muted">
        <Loader2 size={16} className="animate-spin text-brand" aria-hidden /> 자료를 불러오는 중
      </div>
    )
  }
  return (
    <div
      className="flex h-full flex-col bg-panel-sunken outline-none"
      tabIndex={0}
      aria-label={`${path.split('/').pop() ?? '자료'} PDF`}
      onKeyDown={(e) => {
        const step = e.key === 'ArrowRight' || e.key === 'PageDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 0
        if (step === 0) return
        e.preventDefault()
        go(page + step)
      }}
    >
      <div className="flex shrink-0 items-center justify-center gap-2 border-b border-line bg-panel px-3 py-1.5">
        <IconButton label="이전 쪽" disabled={page <= 1} onClick={() => go(page - 1)}>
          <ChevronLeft size={16} aria-hidden />
        </IconButton>
        <span className="tnum min-w-16 text-center font-mono text-[13px] text-text-muted" aria-live="polite">
          {page} / {total}
        </span>
        <IconButton label="다음 쪽" disabled={page >= total} onClick={() => go(page + 1)}>
          <ChevronRight size={16} aria-hidden />
        </IconButton>
      </div>
      <div ref={box} className="min-h-0 flex-1 overflow-auto">
        <canvas ref={canvas} className="mx-auto block" aria-hidden />
      </div>
    </div>
  )
}
