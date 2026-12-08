import type { Variants } from 'motion/react'
import { FileCode2, PackageCheck, RefreshCw, ScanSearch, type LucideIcon } from 'lucide-react'
import type { GenStep } from '../../../data/taskGen'

export const tabId = (id: string) => `gen-tab-${id}`
export const panelId = (id: string) => `gen-panel-${id}`

export const rise: Variants = {
  enter: { opacity: 0, y: 12 },
  center: { opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] } },
}

export const STEP_ICON: Record<GenStep, LucideIcon> = {
  '생성 중': FileCode2,
  '확인 중': ScanSearch,
  '다시 생성 중': RefreshCw,
  '저장 중': PackageCheck,
}
