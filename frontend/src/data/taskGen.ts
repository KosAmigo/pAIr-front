import { ApiError, call } from '../api.ts'

export type GenTrack = 'DEV' | 'BIZ'
export type GenUsage = 'SELF' | 'LIVE'
export type GenMinutes = 20 | 40 | 60
export const GEN_MINUTES: GenMinutes[] = [20, 40, 60]
export type GenMode = 'NOW' | 'BATCH'
/** 백엔드가 받는 마감(그 밖 값은 400). 화면에 보이는 선택지와 이름은 pages/console/task/formConsts.ts 의 DEADLINE_OPTIONS */
export type BatchHours = 3 | 6 | 12 | 24
export const DEFAULT_BATCH_HOURS: BatchHours = 3
export const AUTO_COUNT_MIN = 1
export const AUTO_COUNT_MAX = 20
export const AUTO_COUNT_DEFAULT = 10

export type TaskGenRequest = {
  track: GenTrack
  topic: string
  trap: string
  usage: GenUsage
  minutes: GenMinutes
  competencies?: string[]
  mode?: GenMode
  batchDeadlineHours?: BatchHours
}

export type GenStep = '생성 중' | '확인 중' | '다시 생성 중' | '저장 중'
/** level 은 실패했을 때의 등급: warn = 재생성을 일으키지 않는 경고. 없으면(예전 기록) fail */
export type GenCheck = { name: string; ok: boolean; detail: string; level?: 'fail' | 'warn' }
export type CheckState = 'pass' | 'warn' | 'fail'
export type JobState = 'QUEUED' | 'RUNNING' | 'DONE' | 'FAILED' | 'CANCELED'
export type GenStepKey =
  'BLUEPRINT' | 'WRITING' | 'CODE' | 'ANSWER' | 'FILLER' | 'QUESTIONS' | 'CODE_CHECK' | 'GATE' | 'FINAL_FIX' | 'SOLO' | 'TRANSLATE' | 'SAVE'
export type GenStepGroup = 'BUILD' | 'CHECK' | 'SAVE'
/** 직군별 단계 계획의 한 칸 (백엔드가 순서대로 준다) */
export type GenPlanStep = { key: GenStepKey; name: string; group: GenStepGroup }
export type TaskGenJob = {
  status: JobState
  step: string | null
  /** 지금 단계 키. null 이면(옛 작업, 대기 중, 백엔드 미배포) step 문장으로 짐작하는 옛 방식을 쓴다 */
  stepKey?: GenStepKey | null
  /** 몇 번째 시도인지 (1부터). 다시 만들면 2 이상 */
  attempt?: number | null
  /** 단계 안의 세부 (예: "C++ 2/3", "결과 기다리는 중") */
  stepDetail?: string | null
  /** 다시 도는 단계 키들. 없으면 [] */
  redoKeys?: GenStepKey[] | null
  steps?: GenPlanStep[] | null
  passed?: boolean | null
  taskCode: string | null
  /** 만들어진 과제가 삭제됐다 (백엔드가 줄 수도 있다). 없어도 DONE 인데 taskCode 가 null 이면 삭제로 본다 */
  taskDeleted?: boolean
  checks: GenCheck[]
  error: string | null
  mode?: GenMode | null
  deadlineAt?: string | null
  queuePosition?: number | null
  /** 대기 중인 이유(예: 실전 회차 진행 중이라 끝나면 시작해요). 없으면 null */
  waitingReason?: string | null
  waitingBatch?: boolean
  trap?: string | null
  usage?: GenUsage | null
  /** 지금까지(끝났으면 최종) 쓴 비용 USD. 단계가 바뀔 때 갱신되고, 배치 응답을 기다리는 동안은 멈춰 있다 */
  costUsd?: number | null
  /** 이 작업의 비용 상한 USD (번역 허용치 포함). 백엔드가 아직 안 줄 수 있다 */
  costCapUsd?: number | null
}

export type JobRow = TaskGenJob & {
  jobId: string
  batchId?: string | null
  topic?: string | null
  track?: GenTrack | null
  minutes?: number | null
  createdAt?: string | null
  /** 실행을 시작한 시각(ISO). 백엔드가 아직 안 줄 수 있다 */
  startedAt?: string | null
  /** 마지막으로 진행이 기록된 시각(ISO). 백엔드가 아직 안 줄 수 있다 */
  lastProgressAt?: string | null
  finishedAt?: string | null
  /** 관리자가 확인한 시각(ISO). 확인한 끝난 작업은 목록(jobs)에 오지 않는다 */
  seenAt?: string | null
}

export type AutoTopic = { situation: string; trap: string; trapType: string; competencies: string[]; minutes?: GenMinutes }

export type AutoForm = {
  track: GenTrack
  minutes: GenMinutes
  minutesMix: boolean
  usage: GenUsage
  count: number
  mode: GenMode
  batchDeadlineHours: BatchHours
}
export type AutoPreviewRequest = { track: GenTrack; minutes?: GenMinutes; minutesMix?: boolean; count: number; exclude?: string[] }
export type AutoRequest = AutoPreviewRequest & { usage: GenUsage; mode: GenMode; batchDeadlineHours?: BatchHours; topics?: AutoTopic[] }
export type AutoResponse = { batchId: string; jobIds: string[] }

export type Suggestion = {
  situation: string
  trap: string
  trapType: string
  competencies: string[]
  why: string
}
export type TopicCheck = { ok: boolean; understood: string; message?: string }
export type SuggestResponse = { topicCheck: TopicCheck | null; suggestions: Suggestion[] }
export type SuggestRequest = { track: GenTrack; topic?: string; exclude?: string[] }

export type GenReport = {
  model: string
  attempts: number
  seconds: number
  inputTokens?: number
  outputTokens?: number
  passed?: boolean
  /** 예전 기록에는 jobRole·difficulty 가 남아 있을 수 있다 */
  form?: (Partial<TaskGenRequest> & { jobRole?: string; difficulty?: string }) | null
  checks: GenCheck[]
  retryError?: string | null
  /** stages = 모델 호출마다 한 줄(stage·model·via). 옛 기록에는 없다 */
  details?: ({ stages?: { stage?: string | null; model?: string | null; via?: string | null }[] | null } & Record<string, unknown>) | null
}

/** GET /api/admin/task-gen/{jobId}/content 응답. 칸이 없거나 null 이면 그 단계는 아직 안 나온 것 */
export type GenContent = {
  jobId?: string
  status?: JobState
  step?: string | null
  updatedAt?: string | null
  form?: {
    track?: GenTrack | null
    topic?: string | null
    trap?: string | null
    usage?: GenUsage | null
    minutes?: number | null
    mode?: GenMode | null
  } | null
  blueprint?: {
    title?: string | null
    summary?: string | null
    scenario?: string | null
    category?: string | null
    competencies?: string[] | null
    api?: string[] | null
    examples?: { input: string; expected: string }[] | null
    flaws?: { what: string; where: string }[] | null
    judgments?: { question: string; options?: string[] | null }[] | null
    neededFiles?: string[] | null
    fillers?: { path: string; summary?: string | null; confusing?: boolean | null }[] | null
    docs?: { path: string; role?: string | null }[] | null
    questionPlan?: string[] | null
  } | null
  writing?: {
    description?: string[] | null
    requirements?: string[] | null
    notes?: string | null
    documents?: { path: string; chars?: number | null }[] | null
  } | null
  code?: { files?: { path: string; chars?: number | null }[] | null } | null
  answer?: {
    hiddenTests?: { path: string; methods?: string[] | null }[] | null
    wrongFixes?: number | null
    altSolutions?: number | null
  } | null
  questions?: { seq?: number | null; type?: string | null; content?: string | null }[] | null
  fillers?: { files?: { path: string; chars?: number | null }[] | null } | null
}

/** 예상 비용 (GET /api/admin/task-gen/cost-estimate). HISTORY = 최근 끝난 작업 중앙값, DEFAULT = 기록이 적어 상한에서 어림한 값 */
export type CostEstimate = {
  track: GenTrack
  minutes: number
  mode: GenMode
  count: number
  perTaskUsd: number
  perTaskCapUsd: number
  totalUsd: number
  totalCapUsd: number
  sampleSize: number
  basis: 'HISTORY' | 'DEFAULT'
}
export type CostEstimateQuery = { track: GenTrack; minutes: GenMinutes; mode: GenMode; count: number }

export function fmtUsd(n: number): string {
  return `$${n < 0.01 && n > 0 ? n.toFixed(3) : n.toFixed(2)}`
}

export function estimateLine(e: CostEstimate): string {
  const base = `예상 약 ${fmtUsd(e.totalUsd)} (과제당 ${fmtUsd(e.perTaskUsd)} · 최대 ${fmtUsd(e.totalCapUsd)})`
  return e.basis === 'DEFAULT' ? `${base} · 기록이 적어 어림값` : base
}

export function costLabel(job: Pick<TaskGenJob, 'status' | 'costUsd'>): string | null {
  if (job.costUsd == null || !Number.isFinite(job.costUsd)) return null
  if (job.status === 'QUEUED') return null
  return job.status === 'RUNNING' ? `지금까지 ${fmtUsd(job.costUsd)}` : fmtUsd(job.costUsd)
}

export function groupCost(jobs: Pick<TaskGenJob, 'costUsd'>[]): number | null {
  const known = jobs.filter((j) => j.costUsd != null && Number.isFinite(j.costUsd))
  return known.length ? known.reduce((n, j) => n + (j.costUsd as number), 0) : null
}

const enc = encodeURIComponent

/** 이 서버가 과제를 생성하지 않을 때(운영 서버) 보여 주는 문구. 백엔드 409 문구와 같다 */
export const GEN_DISABLED_MESSAGE = '이 서버에서는 과제를 생성하지 않아요. 개발용 서버에서 생성하세요'

/** 생성 API가 "이 서버는 생성 안 함"으로 거절한 409인지 */
export const isGenDisabled = (e: unknown): boolean => e instanceof ApiError && e.status === 409 && e.message.includes('생성하지 않아요')

export const taskGenApi = {
  config: () => call<{ enabled: boolean }>('GET', '/api/admin/task-gen/config'),
  costEstimate: (q: CostEstimateQuery) =>
    call<CostEstimate>('GET', `/api/admin/task-gen/cost-estimate?track=${q.track}&minutes=${q.minutes}&mode=${q.mode}&count=${q.count}`),
  start: (req: TaskGenRequest) => call<{ jobId: string }>('POST', '/api/admin/task-gen', req),
  preview: (req: AutoPreviewRequest) => call<AutoTopic[]>('POST', '/api/admin/task-gen/auto/preview', req),
  startAuto: (req: AutoRequest) => call<AutoResponse>('POST', '/api/admin/task-gen/auto', req),
  jobs: () => call<JobRow[]>('GET', '/api/admin/task-gen/jobs?active=true'),
  /** 실패, 취소된 작업을 저장된 호출을 재사용해 이어 간다(새 작업을 만들지 않는다) */
  retry: (jobId: string) => call<TaskGenJob>('POST', `/api/admin/task-gen/jobs/${enc(jobId)}/retry`),
  cancel: (jobId: string) => call<JobRow>('POST', `/api/admin/task-gen/${enc(jobId)}/cancel`),
  /** 끝난 작업 확인(목록에서 빠진다, 멱등) */
  seen: (jobId: string) => call<JobRow>('POST', `/api/admin/task-gen/${enc(jobId)}/seen`),
  seenAll: () => call<{ seen: number }>('POST', '/api/admin/task-gen/seen-all'),
  job: (jobId: string) => call<TaskGenJob>('GET', `/api/admin/task-gen/${enc(jobId)}`),
  content: (jobId: string) => call<GenContent>('GET', `/api/admin/task-gen/${enc(jobId)}/content`),
  suggest: (req: SuggestRequest) => call<SuggestResponse>('POST', '/api/admin/task-gen/suggestions', req),
  report: (code: string) => call<GenReport>('GET', `/api/admin/tasks/${enc(code)}/gen-report`),
}

export function suggestRequest(f: { track: GenTrack; topic?: string }, exclude: string[] = []): SuggestRequest {
  const req: SuggestRequest = { track: f.track }
  if (f.topic?.trim()) req.topic = f.topic.trim()
  if (exclude.length) req.exclude = exclude
  return req
}

export const FILL_FIELDS = ['topic', 'trap'] as const
export type FillField = (typeof FILL_FIELDS)[number]
export const FILL_LABEL: Record<FillField, string> = { topic: '상황', trap: '함정' }

export function overwriteConflicts(f: Pick<TaskGenRequest, 'topic' | 'trap'>, s: Suggestion): FillField[] {
  const to: Record<FillField, string> = { topic: s.situation, trap: s.trap }
  return FILL_FIELDS.filter((k) => f[k].trim() !== '' && f[k].trim() !== to[k].trim())
}

export function applySuggestion<F extends Pick<TaskGenRequest, FillField>>(f: F, s: Suggestion): F {
  return { ...f, topic: s.situation, trap: s.trap }
}

export function nextExclude(prev: string[], got: Pick<Suggestion, 'situation'>[], maxKeep = 15): string[] {
  const all = [...prev, ...got.map((s) => s.situation.trim())].filter(Boolean)
  return [...new Set(all.reverse())].reverse().slice(-maxKeep)
}

export type TrackSuggest = {
  items: Suggestion[]
  topicCheck: TopicCheck | null
  askedTopic: string
  accepted: boolean
  picked: string | null
  exclude: string[]
}
export type SuggestStore = Partial<Record<GenTrack, TrackSuggest>>

export const isAgain = (t: TrackSuggest | undefined, topic: string): t is TrackSuggest =>
  !!t && t.items.length > 0 && t.askedTopic === topic.trim()

export const excludeFor = (t: TrackSuggest | undefined, topic: string): string[] => (isAgain(t, topic) ? t.exclude : [])

export function recordSuggestions(store: SuggestStore, track: GenTrack, topic: string, res: SuggestResponse): SuggestStore {
  const prev = store[track]
  const base = isAgain(prev, topic) ? prev.exclude : []
  const items = res.suggestions ?? []
  return {
    ...store,
    [track]: {
      items,
      topicCheck: res.topicCheck ?? null,
      askedTopic: topic.trim(),
      accepted: false,
      picked: null,
      exclude: nextExclude(base, items),
    },
  }
}

export function pickSuggestion(store: SuggestStore, track: GenTrack, situation: string): SuggestStore {
  const t = store[track]
  return t ? { ...store, [track]: { ...t, picked: situation } } : store
}

export function acceptTopicCheck(store: SuggestStore, track: GenTrack): SuggestStore {
  const t = store[track]
  return t ? { ...store, [track]: { ...t, accepted: true } } : store
}

export const needsTopicCheck = (t: TrackSuggest | undefined): boolean => !!t && t.topicCheck?.ok === false && !t.accepted

export const visibleSuggestions = (t: TrackSuggest | undefined): Suggestion[] | null => (!t || needsTopicCheck(t) ? null : t.items)

export function topicCheckText(topic: string, c: TopicCheck): string {
  return `'${topic.trim()}'를 '${c.understood}'(으)로 이해했어요. ${c.message ? c.message + ' ' : ''}이대로 볼까요?`
}

export function suggestErrorMessage(e: unknown): string {
  if (isGenDisabled(e)) return GEN_DISABLED_MESSAGE
  if (e instanceof ApiError) {
    if (e.status === 429) return '추천을 너무 자주 받았어요(1분에 10번까지). 잠깐 뒤에 다시 눌러 주세요.'
    if (e.status === 503) return 'AI가 지금 추천을 만들지 못했어요. 잠시 후 다시 시도하거나 직접 적어 주세요.'
    if (e.status === 403) return '관리자만 추천을 받을 수 있어요.'
    if (e.status === 404) return '추천 기능이 아직 서버에 없어요. 백엔드를 최신으로 받거나 직접 적어 주세요.'
    if (e.status === 400) return `요청을 확인하세요. ${e.message}`
    return e.message
  }
  return e instanceof Error ? e.message : String(e)
}

const BUILD_STEPS = new Set([
  '대기 중',
  '생성 중',
  '설계도 작성 중',
  '글 작성 중',
  '시작 코드 작성 중',
  '문항 글 작성 중',
  '정답 쪽 작성 중',
  '관련 적은 자료 작성 중',
])

/** 서버의 품질 게이트 단계 이름. 옛 이름은 이미 저장된 생성 작업이 아직 쓸 수 있어 계속 받는다 */
export const GATE_STEP = '품질 게이트 검사 중'
const OLD_GATE_STEP = '관문 검사 중'
/** 서버가 저장 직전 실패 과제를 에이전트로 마무리 수정할 때 보내는 단계 이름(단계 키 FINAL_FIX). 과정은 보여 주지 않는다 */
export const FINAL_FIX_STEP = '마무리 수정 중'

export function toGenStep(raw: string | null, retried: boolean, prev: GenStep | null = null): GenStep {
  if (raw === null) return prev ?? '생성 중'
  if (raw === '다시 생성 중') return '다시 생성 중'
  if (BUILD_STEPS.has(raw)) return retried ? '다시 생성 중' : '생성 중'
  if (raw === '확인 중' || raw === GATE_STEP || raw === OLD_GATE_STEP || raw === FINAL_FIX_STEP) return '확인 중'
  if (raw === '저장 중' || raw === '완료') return '저장 중'
  return prev ?? '생성 중'
}

export function genDetail(raw: string | null, track: GenTrack): string | null {
  if (!raw || raw === '완료' || raw === '다시 생성 중') return null
  switch (raw) {
    case '관련 적은 자료 작성 중':
      return '함께 둘 업무 자료 작성 중'
    case GATE_STEP:
    case OLD_GATE_STEP:
      return '품질 검사 중'
    case '정답 쪽 작성 중':
      return track === 'DEV' ? '정답과 숨은 테스트 작성 중' : '정답 작성 중'
    default:
      return raw
  }
}

export function stepNarration(step: GenStep | null, track: GenTrack): string {
  switch (step) {
    case '확인 중':
      return track === 'DEV'
        ? '만든 코드를 실제로 컴파일하고 테스트를 돌려 보고 있어요'
        : '정답을 다시 계산하고, 다른 모델로 문제를 풀어 보고 있어요'
    case '다시 생성 중':
      return '확인에서 걸린 부분을 알려 주고 한 번 더 만들고 있어요'
    case '저장 중':
      return track === 'DEV'
        ? '시작 코드와 숨은 테스트를 검수 전 상태로 저장하고 있어요'
        : '자료 PDF와 문항을 검수 전 상태로 저장하고 있어요'
    default:
      return track === 'DEV' ? '설명, 시작 코드, 테스트를 쓰고 있어요' : '설명, 자료, 문항을 쓰고 있어요'
  }
}

const STEP_SECONDS: Record<GenStep, number> = { '생성 중': 30, '확인 중': 15, '다시 생성 중': 30, '저장 중': 5 }

export function progressOf(step: GenStep | null, retried: boolean, stepElapsed: number): number {
  const steps = visibleSteps(retried)
  const cur = step ?? '생성 중'
  const at = Math.max(0, steps.indexOf(cur))
  const total = steps.reduce((n, s) => n + STEP_SECONDS[s], 0)
  const before = steps.slice(0, at).reduce((n, s) => n + STEP_SECONDS[s], 0)
  const len = STEP_SECONDS[cur]
  const inStep = len * 0.9 * (1 - Math.exp(-Math.max(0, stepElapsed) / len))
  return Math.min(0.97, (before + inStep) / total)
}

const STEP_FRACTION: Record<string, number> = {
  '대기 중': 0.03,
  '생성 중': 0.05,
  '설계도 작성 중': 0.12,
  '글 작성 중': 0.25,
  '시작 코드 작성 중': 0.3,
  '관련 적은 자료 작성 중': 0.42,
  '문항 글 작성 중': 0.55,
  '정답 쪽 작성 중': 0.68,
  '확인 중': 0.8,
  [GATE_STEP]: 0.8,
  [OLD_GATE_STEP]: 0.8,
  [FINAL_FIX_STEP]: 0.9,
  '다시 생성 중': 0.8,
  '저장 중': 0.93,
  완료: 1,
}
export const stepFraction = (raw: string | null): number | null => (raw === null ? null : (STEP_FRACTION[raw] ?? null))

export const jobFill = (raw: string | null, prev: number): number => advanceProgress(prev, stepFraction(raw) ?? prev)

export const advanceProgress = (old: number, next: number): number => Math.max(old, next)

export const fmtElapsed = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.max(0, sec) % 60).padStart(2, '0')}`

export const STEPS: GenStep[] = ['생성 중', '확인 중', '다시 생성 중', '저장 중']

export function visibleSteps(retried: boolean): GenStep[] {
  return retried ? STEPS : STEPS.filter((s) => s !== '다시 생성 중')
}

export type StepState = 'done' | 'active' | 'todo'
export function stepStates(current: GenStep | null, retried: boolean): { step: GenStep; state: StepState }[] {
  const steps = visibleSteps(retried)
  const at = current ? steps.indexOf(current) : 0
  return steps.map((step, i) => ({ step, state: i < at ? 'done' : i === at ? 'active' : 'todo' }))
}

export function startErrorMessage(e: unknown): string {
  if (isGenDisabled(e)) return GEN_DISABLED_MESSAGE
  if (e instanceof ApiError) {
    if (e.status === 429) return '지금 다른 과제를 만드는 중이에요. 잠시 후 다시 시도하세요.'
    if (e.status === 403) return '관리자만 과제를 만들 수 있어요. 관리자 계정으로 로그인했는지 확인하세요.'
    if (e.status === 400) return `입력을 확인하세요. ${e.message}`
    if (e.message.includes('공용 DB')) {
      return '서버가 공용 DB에 연결된 채 PDF를 이 PC(local 저장소)에만 저장하도록 설정돼 있어 만들 수 없어요. 백엔드 설정을 PAIR_TASKFILE_STORAGE=s3 로 바꾸거나, 로컬 DB로 서버를 켜고 다시 시도하세요.'
    }
    return e.message
  }
  return e instanceof Error ? e.message : String(e)
}

export const checkState = (c: Pick<GenCheck, 'ok' | 'level'>): CheckState => (c.ok ? 'pass' : c.level === 'warn' ? 'warn' : 'fail')

export function countChecks(checks: Pick<GenCheck, 'ok' | 'level'>[]) {
  const n = { pass: 0, warn: 0, fail: 0 }
  for (const c of checks) n[checkState(c)]++
  return n
}

export const allChecksOk = (job: Pick<TaskGenJob, 'checks'>) => countChecks(job.checks).fail === 0

export function validateForm(f: Pick<TaskGenRequest, 'topic' | 'trap'>): Partial<Record<'topic' | 'trap', string>> {
  const e: Partial<Record<'topic' | 'trap', string>> = {}
  if (!f.topic.trim()) e.topic = '상황을 입력하세요'
  if (!f.trap.trim()) e.trap = '함정을 입력하세요'
  return e
}

export function buildGenRequest(
  f: {
    track: GenTrack
    topic: string
    trap: string
    usage: GenUsage
    minutes: GenMinutes
    mode?: GenMode
    batchDeadlineHours?: BatchHours
  },
  competencies?: string[],
): TaskGenRequest {
  const req: TaskGenRequest = { track: f.track, topic: f.topic.trim(), trap: f.trap.trim(), usage: f.usage, minutes: f.minutes }
  if (competencies && competencies.length > 0) req.competencies = competencies
  if (f.mode) {
    req.mode = f.mode
    if (f.mode === 'BATCH') req.batchDeadlineHours = f.batchDeadlineHours ?? DEFAULT_BATCH_HOURS
  }
  return req
}

export function pickedCompetencies(f: Pick<TaskGenRequest, 'topic' | 'trap'>, t: TrackSuggest | undefined): string[] | undefined {
  const s = t?.picked ? t.items.find((i) => i.situation === t.picked) : undefined
  if (!s || f.topic.trim() !== s.situation.trim() || f.trap.trim() !== s.trap.trim()) return undefined
  return s.competencies
}

export async function pollJob(
  jobId: string,
  onUpdate: (job: TaskGenJob) => void,
  opts: {
    signal: AbortSignal
    intervalMs?: number
    maxErrors?: number
    fetchJob?: (id: string) => Promise<TaskGenJob>
    /** 조회가 실패했지만 계속 시도할 때마다 불린다(화면의 '연결 재시도 중' 표시용). 성공하면 onUpdate 가 불린다 */
    onError?: (e: unknown, count: number) => void
  },
): Promise<TaskGenJob> {
  const { signal, intervalMs = 2000, maxErrors = 3, fetchJob = taskGenApi.job, onError } = opts
  let errors = 0
  for (;;) {
    if (signal.aborted) throw new DOMException('aborted', 'AbortError')
    try {
      const job = await fetchJob(jobId)
      errors = 0
      if (signal.aborted) throw new DOMException('aborted', 'AbortError')
      onUpdate(job)
      if (job.status !== 'RUNNING' && job.status !== 'QUEUED') return job
    } catch (e) {
      if (signal.aborted) throw new DOMException('aborted', 'AbortError')
      // 작업이 없다는 404 는 다시 읽어도 소용없으니 바로 알린다
      if (e instanceof ApiError && e.status === 404) throw e
      if (++errors >= maxErrors) throw e
      onError?.(e, errors)
    }
    await new Promise<void>((resolve) => {
      const t = setTimeout(resolve, intervalMs)
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(t)
          resolve()
        },
        { once: true },
      )
    })
  }
}

export const DEFAULT_TRACK: GenTrack = 'DEV'
export const DEFAULT_MODE: GenMode = 'BATCH'
export const DEFAULT_AUTO: Omit<AutoForm, 'track'> = {
  minutes: 60,
  minutesMix: true,
  usage: 'SELF',
  count: AUTO_COUNT_DEFAULT,
  mode: DEFAULT_MODE,
  batchDeadlineHours: DEFAULT_BATCH_HOURS,
}

export function clampCount(v: unknown, fallback: number = AUTO_COUNT_DEFAULT): number {
  if (v === null || v === undefined || (typeof v === 'string' && v.trim() === '')) return fallback
  const n = Math.trunc(Number(v))
  if (!Number.isFinite(n)) return fallback
  return Math.min(AUTO_COUNT_MAX, Math.max(AUTO_COUNT_MIN, n))
}

export type MinutesPart = { minutes: GenMinutes; count: number }

/** 골고루: 개수를 20·40·60분에 똑같이 나누고, 남는 1개는 40분, 2개는 40·60분에 (백엔드 TaskAutoService.mixCounts 와 같은 규칙) */
export function mixParts(n: number): MinutesPart[] {
  const base = Math.floor(n / 3)
  const rest = n % 3
  return [
    { minutes: 20, count: base },
    { minutes: 40, count: base + (rest >= 1 ? 1 : 0) },
    { minutes: 60, count: base + (rest === 2 ? 1 : 0) },
  ]
}

/** 비용 계산용: 골고루면 시간대별 개수, 아니면 한 덩어리. 골고루일 때 받은 주제가 있으면 주제의 실제 minutes 로 센다 */
export function costParts(f: Pick<AutoForm, 'minutes' | 'minutesMix'>, count: number, topics?: AutoTopic[] | null): MinutesPart[] {
  if (!f.minutesMix) return [{ minutes: f.minutes, count }]
  if (!topics?.length || topics.some((t) => !t.minutes)) return mixParts(count).filter((p) => p.count > 0)
  return GEN_MINUTES.map((m) => ({ minutes: m, count: topics.filter((t) => t.minutes === m).length })).filter((p) => p.count > 0)
}

/** "20분 1 · 40분 2 · 60분 2" */
export function mixSummary(n: number): string {
  return mixParts(n)
    .map((p) => `${p.minutes}분 ${p.count}`)
    .join(' · ')
}

export function previewRequest(f: AutoForm, exclude: string[] = []): AutoPreviewRequest {
  const req: AutoPreviewRequest = { track: f.track, count: clampCount(f.count) }
  if (f.minutesMix) req.minutesMix = true
  else req.minutes = f.minutes
  if (exclude.length) req.exclude = exclude
  return req
}

export function autoRequest(f: AutoForm, topics?: AutoTopic[] | null): AutoRequest {
  const req: AutoRequest = { track: f.track, count: topics?.length ? topics.length : clampCount(f.count), usage: f.usage, mode: f.mode }
  if (f.minutesMix) req.minutesMix = true
  else req.minutes = f.minutes
  if (f.mode === 'BATCH') req.batchDeadlineHours = f.batchDeadlineHours
  if (topics?.length) req.topics = topics
  return req
}

export const rerollExclude = (seen: string[], shown: Pick<AutoTopic, 'situation'>[], maxKeep = 30) => nextExclude(seen, shown, maxKeep)

export const removeTopic = (topics: AutoTopic[], situation: string): AutoTopic[] => topics.filter((t) => t.situation !== situation)

const GROUP_NAME: Record<GenStepGroup, string> = { BUILD: '생성', CHECK: '확인', SAVE: '저장' }
export type PlanStepState = 'done' | 'active' | 'todo'
export type PlanStep = GenPlanStep & { state: PlanStepState; redo: boolean }
export type StepPlan = {
  steps: PlanStep[]
  /** 지금 칸의 위치 (0부터) */
  at: number
  total: number
  /** 끝난 칸 수 / 전체 칸 수 */
  done: number
  attempt: number
  groupName: string
  /** 카드 오른쪽에 붙는 아주 작은 글자. 예: "생성 3/5 시작 코드", "2차 생성 1/2 (글, 정답)" */
  label: string
  detail: string | null
}

/** 단계 계획이 있으면 그대로 계산하고, 없으면 null (옛 짐작 방식을 쓴다). 카드와 상세가 같이 쓴다 */
export function stepPlanOf(j: Pick<TaskGenJob, 'stepKey' | 'steps' | 'attempt' | 'redoKeys' | 'stepDetail'>): StepPlan | null {
  const plan = j.steps
  if (!j.stepKey || !Array.isArray(plan) || plan.length === 0) return null
  const at = plan.findIndex((p) => p.key === j.stepKey)
  if (at < 0) return null
  const redoKeys = (j.redoKeys ?? []).filter((k) => plan.some((p) => p.key === k))
  const attempt = j.attempt && j.attempt > 1 ? j.attempt : 1
  // 다시 만들 때 그대로 두는 단계(다시 도는 단계 사이에 낀 것)는 앞 시도에서 끝난 것으로 본다
  const lastRedo = attempt > 1 ? Math.max(-1, ...redoKeys.map((k) => plan.findIndex((p) => p.key === k))) : -1
  const steps: PlanStep[] = plan.map((p, i) => {
    const redo = attempt > 1 && redoKeys.includes(p.key)
    const kept = attempt > 1 && !redo && i < lastRedo
    return { ...p, redo, state: i === at ? 'active' : i < at || kept ? 'done' : 'todo' }
  })
  const cur = plan[at]
  const group = plan.filter((p) => p.group === cur.group)
  const groupName = GROUP_NAME[cur.group] ?? cur.group
  const redoAt = redoKeys.indexOf(cur.key)
  const redoNames = redoKeys.map((k) => plan.find((p) => p.key === k)?.name ?? k).join(', ')
  const label =
    attempt > 1 && redoAt >= 0
      ? `${attempt}차 ${groupName} ${redoAt + 1}/${redoKeys.length} (${redoNames})`
      : `${attempt > 1 ? `${attempt}차 ` : ''}${groupName} ${group.findIndex((p) => p.key === cur.key) + 1}/${group.length} ${cur.name}`
  return {
    steps,
    at,
    total: plan.length,
    done: steps.filter((x) => x.state === 'done').length,
    attempt,
    groupName,
    label,
    detail: j.stepDetail?.trim() || null,
  }
}

export type JobTone = 'wait' | 'run' | 'batch' | 'done' | 'warn' | 'fail' | 'cancel'
export type JobView = { tone: JobTone; label: string; sub: string | null; done: boolean }

export function fmtClock(iso: string | null | undefined): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function checkSummary(checks: Pick<GenCheck, 'ok' | 'level'>[]): string {
  const c = countChecks(checks)
  return `통과 ${c.pass} · 경고 ${c.warn} · 실패 ${c.fail}`
}

export function jobView(j: JobRow): JobView {
  const checks = j.checks ?? []
  switch (j.status) {
    case 'QUEUED':
      return { tone: 'wait', label: j.queuePosition ? `대기 ${j.queuePosition}번째` : '대기 중', sub: j.waitingReason ?? null, done: false }
    case 'RUNNING': {
      if (j.waitingBatch) return { tone: 'batch', label: '결과 기다리는 중', sub: null, done: false }
      const step = toGenStep(j.step, j.step === '다시 생성 중')
      const detail = genDetail(j.step, j.track ?? 'DEV')
      const sub = detail && detail !== step ? detail : ''
      return { tone: 'run', label: step, sub: sub || null, done: false }
    }
    case 'DONE': {
      const c = countChecks(checks)
      const failed = j.passed === false || c.fail > 0
      return {
        tone: failed ? 'fail' : c.warn > 0 ? 'warn' : 'done',
        label: failed ? '검수 실패' : '통과',
        sub: checks.length ? checkSummary(checks) : null,
        done: true,
      }
    }
    case 'FAILED':
      return { tone: 'fail', label: '생성 실패', sub: j.error ?? null, done: true }
    case 'CANCELED':
      return { tone: 'cancel', label: '취소됨', sub: null, done: true }
  }
}

export const taskGone = (j: Pick<TaskGenJob, 'status' | 'taskCode' | 'taskDeleted'>): boolean =>
  j.status === 'DONE' && (j.taskDeleted === true || !j.taskCode)

export function jobViewOf(j: JobRow): JobView {
  return taskGone(j) ? { tone: 'cancel', label: '삭제된 과제', sub: null, done: true } : jobView(j)
}

export const canCancel = (j: Pick<JobRow, 'status'>): boolean => j.status === 'QUEUED' || j.status === 'RUNNING'

export function cancelErrorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 409) return '이미 끝나서 취소할 수 없어요.'
    if (e.status === 404) return '작업을 찾을 수 없어요. 목록을 새로 불러올게요.'
    return e.message
  }
  return e instanceof Error ? e.message : String(e)
}

export const reviewHref = (taskCode: string): string => `/console/tasks/${encodeURIComponent(taskCode)}`
