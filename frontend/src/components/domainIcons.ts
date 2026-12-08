import { Building2, Code2, FileStack, FileText, UserRoundCheck, type LucideIcon } from 'lucide-react'

export const TaskIcon: LucideIcon = FileStack

export const TRACK_ICON = { DEV: Code2, BIZ: FileText } as const satisfies Record<'DEV' | 'BIZ', LucideIcon>

/** 직군 색: 개발=파랑(branch-2), 비개발=청록(comp-6). 과제 생성 화면과 과제 목록이 같이 쓴다 */
export const TRACK_TONE: Record<'DEV' | 'BIZ', { tile: string; text: string; ring: string; run: string; bar: string }> = {
  DEV: {
    tile: 'bg-branch-2/10 text-branch-2',
    text: 'text-branch-2',
    ring: 'ring-branch-2/25',
    run: 'bg-gradient-to-br from-branch-2 to-branch-2/65 shadow-[0_6px_16px_-6px_rgb(47_107_255/0.7)]',
    bar: 'bg-gradient-to-r from-branch-2/70 to-branch-2',
  },
  BIZ: {
    tile: 'bg-comp-6/10 text-comp-6',
    text: 'text-comp-6',
    ring: 'ring-comp-6/25',
    run: 'bg-gradient-to-br from-comp-6 to-comp-6/65 shadow-[0_6px_16px_-6px_rgb(8_145_171/0.7)]',
    bar: 'bg-gradient-to-r from-comp-6/70 to-comp-6',
  },
}

export const USAGE_ICON = { SELF: UserRoundCheck, LIVE: Building2 } as const satisfies Record<'SELF' | 'LIVE', LucideIcon>

export const trackIconOf = (type: 'dev' | 'biz'): LucideIcon => TRACK_ICON[type === 'biz' ? 'BIZ' : 'DEV']
