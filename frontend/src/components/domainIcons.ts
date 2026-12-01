import { Building2, Code2, FileStack, FileText, UserRoundCheck, type LucideIcon } from 'lucide-react'

export const TaskIcon: LucideIcon = FileStack

export const TRACK_ICON = { DEV: Code2, BIZ: FileText } as const satisfies Record<'DEV' | 'BIZ', LucideIcon>

export const USAGE_ICON = { SELF: UserRoundCheck, LIVE: Building2 } as const satisfies Record<'SELF' | 'LIVE', LucideIcon>

export const trackIconOf = (type: 'dev' | 'biz'): LucideIcon => TRACK_ICON[type === 'biz' ? 'BIZ' : 'DEV']
