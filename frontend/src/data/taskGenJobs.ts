import { STATS } from './stats.ts'
import {
  fmtClock,
  jobViewOf,
  stepPlanOf,
  type GenContent,
  type GenMode,
  type GenStepKey,
  type GenTrack,
  type JobRow,
  type JobState,
} from './taskGen.ts'

export const activeCount = (rows: Pick<JobRow, 'status'>[] | null): number =>
  (rows ?? []).filter((j) => j.status === 'QUEUED' || j.status === 'RUNNING').length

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

/** 실행 중인데 이만큼(분) 진행 기록이 없으면 '응답 없음'으로 본다. 백엔드가 lastProgressAt 을 줄 때만 판단한다 */
export const STALL_MINUTES = 15

type Progress = Pick<JobRow, 'status' | 'startedAt' | 'lastProgressAt' | 'waitingBatch'>

/** 실행 중인 작업이 오래 진행 기록이 없는가. 배치 응답을 기다리는 중이거나 시각 값이 없으면 false */
export function isStalled(j: Progress, now: number = Date.now()): boolean {
  if (j.status !== 'RUNNING' || j.waitingBatch) return false
  const t = Date.parse(j.lastProgressAt ?? '')
  return Number.isFinite(t) && now - t >= STALL_MINUTES * 60000
}

/** "시작 3분 전 · 마지막 진행 1분 전". 둘 다 없으면 null */
export function progressLabel(j: Progress, now: number = Date.now()): string | null {
  if (j.status !== 'RUNNING') return null
  const started = agoLabel(j.startedAt, now)
  const last = agoLabel(j.lastProgressAt, now)
  const parts = [started && `시작 ${started}`, last && `마지막 진행 ${last}`].filter(Boolean)
  return parts.length ? parts.join(' · ') : null
}

export const JOBS_BUSY_MS = 3000
export const JOBS_IDLE_MS = 30000
/** 진행 중인 작업이 전부 응답 없음이면 3초마다 읽을 이유가 없어 느리게 읽는다 */
export const jobsPollMs = (rows: (Pick<JobRow, 'status'> & Partial<Progress>)[] | null, now: number = Date.now()): number => {
  if (rows === null) return JOBS_BUSY_MS
  const active = rows.filter((j) => j.status === 'QUEUED' || j.status === 'RUNNING')
  if (active.length === 0) return JOBS_IDLE_MS
  const allStalled = active.every((j) => j.status === 'RUNNING' && isStalled(j as Progress, now))
  return allStalled ? JOBS_IDLE_MS : JOBS_BUSY_MS
}

export function newlyDone(prev: Pick<JobRow, 'jobId' | 'status'>[] | null, next: Pick<JobRow, 'jobId' | 'status'>[]): string[] {
  if (!prev) return []
  const before = new Map(prev.map((j) => [j.jobId, j.status]))
  return next.filter((j) => j.status === 'DONE' && before.has(j.jobId) && before.get(j.jobId) !== 'DONE').map((j) => j.jobId)
}

export const generatingHref = (jobId?: string | null): string =>
  jobId ? `/console/tasks/generating?job=${encodeURIComponent(jobId)}` : '/console/tasks/generating'

export type ContentBlock = { label: string; lines: string[]; adminOnly?: boolean; size?: 'short' | 'doc' }

// 짧은 칸(한 줄에 최대 3개)은 블록 종류로 정한다. 글자 수로 정하면 내용에 따라 화면이 흔들린다.
const SHORT_LABELS = new Set(['제목', '분류', '역량', '필요한 파일', '문서 목록', '오답 · 다른 풀이'])
export type ContentKey = 'blueprint' | 'writing' | 'code' | 'answer' | 'questions' | 'fillers'
export type ContentSection = { key: ContentKey; title: string; ready: boolean; adminOnly: boolean; blocks: ContentBlock[] }

const competencyName = (k: string): string => STATS.find((s) => s.key === k)?.name ?? k

export const NOTES_LABEL = 'NOTES.md (응시자 자료)'

const list = <T>(v: T[] | null | undefined): T[] => (Array.isArray(v) ? v : [])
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
          ...block(
            '예시',
            list(bp.examples).map((e) => `${e.input} → ${e.expected}`),
          ),
          ...block(
            '결함 (무엇을 · 어디에)',
            list(bp.flaws).map((f) => `${f.what} · ${f.where}`),
            true,
          ),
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
          ...block(
            '문서 목록',
            list(w.documents).map((d) => `${d.path}${chars(d.chars)}`),
          ),
        ],
  })
  if (t !== 'BIZ') {
    out.push({
      key: 'code',
      title: '시작 코드',
      ready: !!c?.code,
      adminOnly: false,
      blocks: c?.code
        ? block(
            '파일',
            list(c.code.files).map((f) => `${f.path}${chars(f.chars)}`),
          )
        : [],
    })
  }
  if (t !== 'DEV') {
    const q = c?.questions
    out.push({
      key: 'questions',
      title: '문항',
      ready: !!q,
      adminOnly: false,
      blocks: q
        ? block(
            '문항',
            list(q).map((x) => `${x.seq != null ? `${x.seq}. ` : ''}${x.type ? `[${x.type}] ` : ''}${x.content ?? ''}`.trim()),
          )
        : [],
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
          ...block(
            '숨은 테스트',
            list(a.hiddenTests).map((h) => `${h.path}${list(h.methods).length ? ` — ${list(h.methods).join(', ')}` : ''}`),
          ),
          ...block(
            '오답 · 다른 풀이',
            typeof a.wrongFixes === 'number' || typeof a.altSolutions === 'number'
              ? [`오답 ${a.wrongFixes ?? 0}개 · 다른 풀이 ${a.altSolutions ?? 0}개`]
              : [],
          ),
        ],
  })
  const f = c?.fillers
  out.push({
    key: 'fillers',
    title: '관련 자료',
    ready: !!f,
    adminOnly: false,
    blocks: f
      ? block(
          '파일',
          list(f.files).map((x) => `${x.path}${chars(x.chars)}`),
        )
      : [],
  })
  return out
}

/** 단계 키를 하는 일로 나눈다: 쓰는 중 / 검사 중 / 실행 중 / 번역 중 */
export type WorkKind = 'write' | 'check' | 'run' | 'translate'
const KIND_OF: Record<GenStepKey, WorkKind> = {
  BLUEPRINT: 'write',
  WRITING: 'write',
  CODE: 'write',
  ANSWER: 'write',
  FILLER: 'write',
  QUESTIONS: 'write',
  SAVE: 'write',
  CODE_CHECK: 'run',
  GATE: 'check',
  FINAL_FIX: 'check',
  SOLO: 'check',
  TRANSLATE: 'translate',
}
export const workKindOfStep = (key: GenStepKey | null | undefined): WorkKind => (key ? (KIND_OF[key] ?? 'write') : 'write')

/** 상태 아이콘이 보여 줄 모양. 앞의 넷은 일하는 중, 다음 셋은 기다리는 중(둘레 링이 돈다) */
export type StatusKind = WorkKind | 'batch' | 'queue' | 'session' | 'redo' | 'done' | 'fail' | 'cancel' | 'gone'
export const isWaitingKind = (k: StatusKind): boolean => k === 'batch' || k === 'queue' || k === 'session'

export function statusKindOf(j: JobRow): StatusKind {
  switch (j.status) {
    case 'QUEUED':
      return j.waitingReason?.trim() ? 'session' : 'queue'
    case 'RUNNING': {
      if (j.waitingBatch) return 'batch'
      const plan = stepPlanOf(j)
      if (plan && plan.attempt > 1) return 'redo'
      return workKindOfStep(j.stepKey)
    }
    case 'FAILED':
      return 'fail'
    case 'CANCELED':
      return 'cancel'
    case 'DONE':
      return jobViewOf(j).tone === 'cancel' ? 'gone' : jobViewOf(j).tone === 'fail' ? 'fail' : 'done'
  }
}

export type StageTone = 'run' | 'wait' | 'done' | 'fail' | 'cancel'
export type StageBadge = {
  /** 큰 글씨. 예: "3/10", "대기", "완료" */
  top: string
  /** 단계 번호가 있을 때만 (막대와 같은 값) */
  num: { current: number; total: number } | null
  /** 아래 줄. 단계 이름 또는 지금 상태. 예: "시작 코드", "Python 번역", "2번째" */
  name: string
  /** 다시 만들기 표시. 예: "다시 2차" */
  retry: string | null
  tone: StageTone
}

/** 단계 안의 세부 글("C++ 2/3")에서 번역 대상 언어만 꺼낸다 */
export function translateLang(detail: string | null | undefined): string | null {
  const m = detail?.trim().match(/^([^\s/]+)(?:\s+\d+\/\d+)?$/)
  return m && !/^\d/.test(m[1]) ? m[1] : null
}

/** 진행 막대 오른쪽의 두 줄. 번호와 이름은 단계 계획(stepPlanOf)에서 가져온다 */
export function stageBadge(j: JobRow): StageBadge {
  const v = jobViewOf(j)
  const plan = j.status === 'RUNNING' ? stepPlanOf(j) : null
  const retry = plan && plan.attempt > 1 ? `다시 ${plan.attempt}차` : null
  switch (j.status) {
    case 'QUEUED':
      return {
        top: '대기',
        num: null,
        name: j.waitingReason?.trim() ? '회차 끝나면 시작' : j.queuePosition ? `${j.queuePosition}번째` : '순서 기다림',
        retry: null,
        tone: 'wait',
      }
    case 'RUNNING': {
      if (!plan)
        return { top: '진행', num: null, name: j.waitingBatch ? '결과 대기' : v.label, retry: null, tone: j.waitingBatch ? 'wait' : 'run' }
      const cur = plan.steps[plan.at]
      const num = { current: plan.at + 1, total: plan.total }
      const lang = cur.key === 'TRANSLATE' ? translateLang(j.stepDetail) : null
      const name = j.waitingBatch ? '결과 대기' : lang ? `${lang} 번역` : cur.name
      return { top: `${num.current}/${num.total}`, num, name, retry, tone: j.waitingBatch ? 'wait' : 'run' }
    }
    case 'FAILED':
      return { top: '실패', num: null, name: '생성 실패', retry: null, tone: 'fail' }
    case 'CANCELED':
      return { top: '취소', num: null, name: '취소됨', retry: null, tone: 'cancel' }
    case 'DONE':
      if (v.tone === 'cancel') return { top: '삭제됨', num: null, name: '과제 없음', retry: null, tone: 'cancel' }
      return { top: '완료', num: null, name: v.label, retry: null, tone: v.tone === 'fail' ? 'fail' : 'done' }
  }
}

export type CostLevel = 'base' | 'caution' | 'alert' | 'stopped'
export type CostView = { level: CostLevel; pct: number | null; title: string | null }

/** 비용 글씨 색 판정. 상한이 없거나 0이면 기본. 50% 미만 기본, 50~80% 주황, 80% 이상 빨강, 상한 때문에 멈췄으면 stopped */
export function costView(j: Pick<JobRow, 'status' | 'costUsd' | 'costCapUsd' | 'error'>): CostView {
  const cost = j.costUsd
  const cap = j.costCapUsd
  const hasCost = typeof cost === 'number' && Number.isFinite(cost)
  const hasCap = typeof cap === 'number' && Number.isFinite(cap) && cap > 0
  const stopped = j.status === 'FAILED' && /비용\s*상한/.test(j.error ?? '')
  const usd = (n: number) => `$${n.toFixed(2)}`
  const pct = hasCost && hasCap ? cost / cap : null
  const title = hasCost && hasCap ? `${usd(cost)} / 상한 ${usd(cap)}` : null
  if (stopped) return { level: 'stopped', pct, title: title ?? '비용 상한에 닿아 멈췄어요' }
  if (pct === null) return { level: 'base', pct, title }
  return { level: pct >= 0.8 ? 'alert' : pct >= 0.5 ? 'caution' : 'base', pct, title }
}

export type ListTab = 'active' | 'done'

/** 목록 탭: 주소의 ?list= 값을 우선하고, 없으면 끝난 작업이 열려 있을 때만 완료됨 */
export function listTabOf(param: string | null | undefined, selected: Pick<JobRow, 'status'> | null | undefined): ListTab {
  if (param === 'active' || param === 'done') return param
  return selected && isEnded(selected.status) ? 'done' : 'active'
}

/** 완료됨 탭 점: 아직 안 본 끝난 작업이 있는가 */
export const hasUnreadDone = (rows: Pick<JobRow, 'jobId' | 'status'>[], read: ReadonlySet<string>): boolean =>
  rows.some((j) => isEnded(j.status) && !read.has(j.jobId))

export function modeLabel(mode: GenMode | null | undefined, deadlineAt?: string | null): string {
  if (mode !== 'BATCH') return '즉시'
  const d = fmtClock(deadlineAt)
  return d ? `절약 · 마감 ${d}` : '절약'
}
