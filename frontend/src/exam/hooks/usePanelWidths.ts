import { useState } from 'react'

export const WIDTHS_KEY = 'exam-panel-widths'
export const DEFAULT_WIDTHS = { side: 280, questions: 360, chat: 380 }
export const MIN_WIDTHS = { side: 220, questions: 280, chat: 300 }
export const RAIL_WIDTH = 48
export const CENTER_MIN = 360

export function usePanelWidths() {
  const [widths, setWidths] = useState<typeof DEFAULT_WIDTHS>(() => {
    try {
      return { ...DEFAULT_WIDTHS, ...JSON.parse(localStorage.getItem(WIDTHS_KEY) ?? '{}') }
    } catch {
      return DEFAULT_WIDTHS
    }
  })
  const setWidth = (key: keyof typeof DEFAULT_WIDTHS, width: number) => {
    const next = { ...widths, [key]: width }
    setWidths(next)
    try {
      localStorage.setItem(WIDTHS_KEY, JSON.stringify(next))
    } catch {
      // 저장이 막힌 브라우저에서는 이번 화면에서만 유지한다
    }
  }
  return [widths, setWidth] as const
}

export const maxPanelWidth = (panel: HTMLElement) => {
  const grid = panel.parentElement!
  const center = grid.querySelector<HTMLElement>(':scope > [data-tour="editor"]')!
  return panel.getBoundingClientRect().width + center.getBoundingClientRect().width - CENTER_MIN
}
