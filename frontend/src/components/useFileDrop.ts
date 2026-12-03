import { useCallback, useEffect, useRef, useState } from 'react'
import type { DragEvent } from 'react'
import { hasFiles, pickDropFile } from '../lib/fileDrop'

/**
 * 파일을 끌어다 놓는 영역. 놓은 .csv/.xlsx 하나를 onFile로 넘기고, 그 밖은 error로 알린다.
 * 이 훅을 쓰는 화면에서는 영역 밖에 떨어뜨려도 브라우저가 파일을 열지 않는다.
 */
export function useFileDrop(onFile: (f: File) => void, disabled = false) {
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const depth = useRef(0)
  const onFileRef = useRef(onFile)
  useEffect(() => {
    onFileRef.current = onFile
  })

  useEffect(() => {
    const stop = (e: globalThis.DragEvent) => {
      if (hasFiles(e.dataTransfer?.types)) e.preventDefault()
    }
    window.addEventListener('dragover', stop)
    window.addEventListener('drop', stop)
    return () => {
      window.removeEventListener('dragover', stop)
      window.removeEventListener('drop', stop)
    }
  }, [])

  const onDragEnter = useCallback(
    (e: DragEvent) => {
      if (disabled || !hasFiles(e.dataTransfer.types)) return
      e.preventDefault()
      depth.current += 1
      setDragging(true)
      setError(null)
    },
    [disabled],
  )
  const onDragOver = useCallback(
    (e: DragEvent) => {
      if (disabled || !hasFiles(e.dataTransfer.types)) return
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
    },
    [disabled],
  )
  const onDragLeave = useCallback((e: DragEvent) => {
    if (!hasFiles(e.dataTransfer.types)) return
    depth.current = Math.max(0, depth.current - 1)
    if (depth.current === 0) setDragging(false)
  }, [])
  const onDrop = useCallback(
    (e: DragEvent) => {
      if (!hasFiles(e.dataTransfer.types)) return
      e.preventDefault()
      depth.current = 0
      setDragging(false)
      if (disabled) return
      const pick = pickDropFile(e.dataTransfer.files)
      if (!pick) return
      if (pick.file) {
        setError(null)
        onFileRef.current(pick.file)
      } else setError(pick.error)
    },
    [disabled],
  )

  return { dragging, error, dropProps: { onDragEnter, onDragOver, onDragLeave, onDrop } }
}
