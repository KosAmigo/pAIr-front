import type { GenReport } from './taskGen.ts'

export type StageGroupKey = 'blueprint' | 'writing' | 'code' | 'questions' | 'answer' | 'fillers' | 'judge' | 'other'
export const GROUP_LABEL: Record<StageGroupKey, string> = {
  blueprint: '설계도',
  writing: '글',
  code: '코드',
  questions: '문항',
  answer: '정답',
  fillers: '자료',
  judge: '검사',
  other: '기타',
}
const ORDER: StageGroupKey[] = ['blueprint', 'writing', 'code', 'questions', 'answer', 'fillers', 'judge', 'other']

export function stageGroup(stage: string | null | undefined): StageGroupKey {
  const s = (stage ?? '').toLowerCase()
  if (/설계|blueprint|design/.test(s)) return 'blueprint'
  if (/정답|answer|hidden|solution/.test(s)) return 'answer'
  if (/자료|filler|document|doc/.test(s)) return 'fillers'
  if (/문항|question/.test(s)) return 'questions'
  if (/코드|code|starter/.test(s)) return 'code'
  if (/검사|확인|judge|check|verify|review/.test(s)) return 'judge'
  if (/글|writ|desc/.test(s)) return 'writing'
  return 'other'
}

export function shortModel(model: string | null | undefined): string {
  const m = (model ?? '').trim()
  if (!m) return '-'
  return m
    .replace(/^gpt-\d+(?:\.\d+)*-/i, '')
    .replace(/^claude-/i, '')
    .replace(/-\d.*$/, '')
}

export type StageRow = { key: StageGroupKey; label: string; models: string[]; calls: number; batch: number; now: number }
export type StageSummary = { rows: StageRow[]; batch: number; now: number; hasBatch: boolean }

type Call = { stage?: string | null; model?: string | null; via?: string | null }
const isBatch = (via: string | null | undefined) => /batch|배치/i.test(via ?? '')

export function stageSummary(r: Pick<GenReport, 'details'>): StageSummary | null {
  const stages = r.details?.stages
  if (!Array.isArray(stages) || stages.length === 0) return null
  const map = new Map<StageGroupKey, StageRow>()
  let batch = 0
  let now = 0
  for (const c of stages as Call[]) {
    const key = stageGroup(c.stage)
    const row = map.get(key) ?? { key, label: GROUP_LABEL[key], models: [], calls: 0, batch: 0, now: 0 }
    const m = shortModel(c.model)
    if (m !== '-' && !row.models.includes(m)) row.models.push(m)
    row.calls++
    if (isBatch(c.via)) {
      row.batch++
      batch++
    } else {
      row.now++
      now++
    }
    map.set(key, row)
  }
  return { rows: ORDER.flatMap((k) => map.get(k) ?? []), batch, now, hasBatch: batch > 0 }
}

export const modelLine = (s: StageSummary): string => s.rows.map((r) => `${r.label} ${r.models.join('/') || '-'}`).join(' · ')

export const countRows = (s: StageSummary): { label: string; n: number; redo: boolean }[] =>
  s.rows.filter((r) => r.key !== 'judge').map((r) => ({ label: r.label, n: r.calls, redo: r.calls > 1 }))
