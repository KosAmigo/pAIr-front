import { useState } from 'react'

const KEY = 'exam-output-height'
export const OUTPUT_DEFAULT = 240
export const OUTPUT_MIN = 120
/** 출력 칸을 키워도 편집기에 남겨 두는 최소 높이 */
export const EDITOR_MIN = 160

export function useOutputHeight() {
  const [height, setHeight] = useState<number>(() => {
    const saved = Number(localStorage.getItem(KEY))
    return saved >= OUTPUT_MIN ? saved : OUTPUT_DEFAULT
  })
  const update = (h: number) => {
    setHeight(h)
    try {
      localStorage.setItem(KEY, String(h))
    } catch {
      // 저장이 막힌 브라우저에서는 이번 화면에서만 유지한다
    }
  }
  return [height, update] as const
}
