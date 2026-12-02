import { STATS } from './stats.ts'
import { fmtClock, type GenContent, type GenMode, type GenTrack, type JobRow, type JobState } from './taskGen.ts'

export const activeCount = (rows: Pick<JobRow, 'status'>[] | null): number => (rows ?? []).filter((j) => j.status === 'QUEUED' || j.status === 'RUNNING').length

export const isEnded = (status: JobState | null | undefined): boolean => status === 'DONE' || status === 'FAILED' || status === 'CANCELED'

export function agoLabel(iso: string | null | undefined, now: number = Date.now()): string | null {
  const t = iso ? Date.parse(iso) : NaN
  if (!Number.isFinite(t)) return null
  const min = Math.floor(Math.max(0, now - t) / 60000)
  if (min < 1) return '방금'
  if (min < 60) return `${min}분 전`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h}시간 전`
  const d = Math.floor(h / 24)
  return d === 1 ? '어제' : `${d}일 전`
}

export const JOBS_BUSY_MS = 3000
export const JOBS_IDLE_MS = 30000
export const jobsPollMs = (rows: Pick<JobRow, 'status'>[] | null): number => (rows === null || activeCount(rows) > 0 ? JOBS_BUSY_MS : JOBS_IDLE_MS)

export function newlyDone(prev: Pick<JobRow, 'jobId' | 'status'>[] | null, next: Pick<JobRow, 'jobId' | 'status'>[]): string[] {
  if (!prev) return []
  const before = new Map(prev.map((j) => [j.jobId, j.status]))
  return next.filter((j) => j.status === 'DONE' && before.has(j.jobId) && before.get(j.jobId) !== 'DONE').map((j) => j.jobId)
}

export const generatingHref = (jobId?: string | null): string => (jobId ? `/console/tasks/generating?job=${encodeURIComponent(jobId)}` : '/console/tasks/generating')

export type ContentBlock = { label: string; lines: string[]; adminOnly?: boolean; size?: 'short' | 'doc' }

// 짧은 칸(한 줄에 최대 3개)은 블록 종류로 정한다. 글자 수로 정하면 내용에 따라 화면이 흔들린다.
const SHORT_LABELS = new Set(['제목', '분류', '역량', '필요한 파일', '문서 목록', '오답 · 다른 풀이'])
export type ContentKey = 'blueprint' | 'writing' | 'code' | 'answer' | 'questions' | 'fillers'
export type ContentSection = { key: ContentKey; title: string; ready: boolean; adminOnly: boolean; blocks: ContentBlock[] }

const competencyName = (k: string): string => STATS.find((s) => s.key === k)?.name ?? k

export const NOTES_LABEL = 'NOTES.md (응시자 자료)'

const list = <T,>(v: T[] | null | undefined): T[] => (Array.isArray(v) ? v : [])
const nonEmpty = (v: string | null | undefined): string[] => (v && v.trim() ? [v.trim()] : [])
const chars = (n: number | null | undefined) => (typeof n === 'number' ? ` · ${n.toLocaleString('ko-KR')}자` : '')

function block(label: string, lines: string[], adminOnly?: boolean): ContentBlock[] {
  const size = SHORT_LABELS.has(label) ? ('short' as const) : label === NOTES_LABEL ? ('doc' as const) : undefined
  return lines.length ? [{ label, lines, ...(adminOnly ? { adminOnly } : {}), ...(size ? { size } : {}) }] : []
}

export function contentSections(c: GenContent | null, track: GenTrack | null): ContentSection[] {
  const t = track ?? c?.form?.track ?? null
  const bp = c?.blueprint
  const out: ContentSection[] = []
  out.push({
    key: 'blueprint',
    title: '설계도',
    ready: !!bp,
    adminOnly: false,
    blocks: !bp
      ? []
      : [
          ...block('제목', nonEmpty(bp.title)),
          ...block('요약', nonEmpty(bp.summary)),
          ...block('상황', nonEmpty(bp.scenario)),
          ...block('분류', nonEmpty(bp.category)),
          ...block('역량', list(bp.competencies).map(competencyName)),
          ...block('공개 API', list(bp.api)),
          ...block('예시', list(bp.examples).map((e) => `${e.input} → ${e.expected}`)),
          ...block('결함 (무엇을 · 어디에)', list(bp.flaws).map((f) => `${f.what} · ${f.where}`), true),
          ...block(
            '판단 지점',
            list(bp.judgments).map((j) => (list(j.options).length ? `${j.question} (${list(j.options).join(' / ')})` : j.question)),
          ),
          ...block('필요한 파일', list(bp.neededFiles)),
          ...block('관련 자료', [
            ...list(bp.fillers).map((f) => `${f.path}${f.summary ? ` — ${f.summary}` : ''}${f.confusing ? ' (헷갈리게 둔 자료)' : ''}`),
            ...list(bp.docs).map((d) => `${d.path}${d.role ? ` — ${d.role}` : ''}`),
          ]),
          ...block('문항 계획', list(bp.questionPlan)),
        ],
  })
  const w = c?.writing
  out.push({
    key: 'writing',
    title: '글',
    ready: !!w,
    adminOnly: false,
    blocks: !w
      ? []
      : [
          ...block('설명', list(w.description)),
          ...block('요구사항', list(w.requirements)),
          ...block(NOTES_LABEL, w.notes && w.notes.trim() ? [w.notes.replace(/\r\n?/g, '\n').trim()] : []),
          ...block('문서 목록', list(w.documents).map((d) => `${d.path}${chars(d.chars)}`)),
        ],
  })
  if (t !== 'BIZ') {
    out.push({ key: 'code', title: '시작 코드', ready: !!c?.code, adminOnly: false, blocks: c?.code ? block('파일', list(c.code.files).map((f) => `${f.path}${chars(f.chars)}`)) : [] })
  }
  if (t !== 'DEV') {
    const q = c?.questions
    out.push({
      key: 'questions',
      title: '문항',
      ready: !!q,
      adminOnly: false,
      blocks: q ? block('문항', list(q).map((x) => `${x.seq != null ? `${x.seq}. ` : ''}${x.type ? `[${x.type}] ` : ''}${x.content ?? ''}`.trim())) : [],
    })
  }
  const a = c?.answer
  out.push({
    key: 'answer',
    title: '정답',
    ready: !!a,
    adminOnly: true,
    blocks: !a
      ? []
      : [
          ...block('숨은 테스트', list(a.hiddenTests).map((h) => `${h.path}${list(h.methods).length ? ` — ${list(h.methods).join(', ')}` : ''}`)),
          ...block('오답 · 다른 풀이', typeof a.wrongFixes === 'number' || typeof a.altSolutions === 'number' ? [`오답 ${a.wrongFixes ?? 0}개 · 다른 풀이 ${a.altSolutions ?? 0}개`] : []),
        ],
  })
  const f = c?.fillers
  out.push({ key: 'fillers', title: '관련 자료', ready: !!f, adminOnly: false, blocks: f ? block('파일', list(f.files).map((x) => `${x.path}${chars(x.chars)}`)) : [] })
  return out
}

export function modeLabel(mode: GenMode | null | undefined, deadlineAt?: string | null): string {
  if (mode !== 'BATCH') return '즉시'
  const d = fmtClock(deadlineAt)
  return d ? `절약 · 마감 ${d}` : '절약'
}
