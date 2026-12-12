// 백엔드 API를 호출하고 로그인 중에는 bearer 토큰을 전달한다. Vite가 /api 요청을 Spring Boot로 넘긴다.
import { authenticatedFetch, AuthRequestError, readAuthSession } from './auth/authApi.ts'
import { inviteForAttempt } from './proctor/liveExam.ts'
import type { QuestionResults } from './data/questions.ts'
import type { CompletionItem, DefinitionTarget } from './lib/liveDiagnostics.ts'

export type TaskType = 'dev' | 'biz'

export type Task = {
  id: string
  type: TaskType
  title: string
  minutes: number
  description: string[]
  requirements: string[]
  notes: string[]
  followUps: string[]
  openFile: string
  editableFile: string | null
  /** 실전에서 은퇴해 자가진단으로 옮겨 온 과제면 'LIVE_RETIRED' (없거나 null 이면 아님) */
  origin?: 'LIVE_RETIRED' | null
}

/**
 * 자가진단 과제 목록의 한 줄 (GET /api/tasks). CLOSED 는 목록에만 보이고 응시는 막힌다.
 * people: 응시하고 채점까지 받은 사람 수(사람마다 첫 응시), averageScore: 그 평균 점수(없으면 null). 서버가 아직 안 주면 없음
 * averageStars: 응시자가 준 별점 평균(1~5, 별점이 3개 미만이면 null), starCount: 별점 수
 */
export type TaskSummary = {
  id: string
  type: TaskType
  title: string
  minutes: number
  status: 'OPEN' | 'CLOSED'
  people?: number
  averageScore?: number | null
  averageStars?: number | null
  starCount?: number
  variants?: TaskVariant[]
  origin?: 'LIVE_RETIRED' | null
  /** 과제 티어(사람 티어 통계와 무관). null 이거나 서버가 안 주면 배치 전(첫 응시 5회 전) */
  tier?: TierName | null
  /** 티어에 반영된 응시 수. 서버가 안 주면 없음 */
  ratedCount?: number
  /** 핵심 역량 key 또는 이름(앞 2개를 카드에 보인다). 공개 목록 API가 아직 안 보내면 없다 */ competencies?: string[]
}

export type TaskLanguage = 'java' | 'python' | 'cpp'
/** 언어를 골라 푸는 과제의 언어판. id 로 응시를 시작한다 */
export type TaskVariant = { id: string; language: TaskLanguage }

export type TaskIssueCategory = 'QUESTION_ERROR' | 'ANSWER_EXPLANATION' | 'DESCRIPTION_GAP' | 'DIFFICULTY' | 'OTHER'
export type TaskIssueStatus = 'NEW' | 'IN_REVIEW' | 'RESOLVED' | 'CLOSED'
/** taskId, taskTitle 은 기준 과제. language 는 건의를 낸 언어판(개발 과제만) */
export type TaskIssue = {
  id: number
  taskId: string
  taskTitle: string
  language?: TaskLanguage | null
  category: TaskIssueCategory
  questionNumber: string | null
  message: string
  status: TaskIssueStatus
  submitterName: string
  submitterEmail: string
  createdAt: string
  updatedAt: string
}
export type TaskIssuePage = { items: TaskIssue[]; page: number; size: number; totalElements: number; totalPages: number }
export type AnnouncementLevel = 'INFO' | 'WARNING' | 'ERROR'
export type Announcement = {
  id: number
  message: string
  level: AnnouncementLevel
  createdAt: string
  endsAt: string | null
  closedAt: string | null
  active: boolean
}
/** 장애·점검 공지. active 는 로그인 없이 읽는다(GET /api/announcements), 나머지는 관리자 전용 */
export const announcementsApi = {
  active: () => call<Announcement[]>('GET', '/api/announcements'),
  recent: () => call<Announcement[]>('GET', '/api/admin/announcements'),
  create: (request: { message: string; level: AnnouncementLevel; endsAt: string | null }) =>
    call<Announcement>('POST', '/api/admin/announcements', request),
  close: (id: number) => call<Announcement>('POST', `/api/admin/announcements/${id}/close`),
}

export const taskIssuesApi = {
  submit: (request: { taskId: string; category: TaskIssueCategory; questionNumber: string | null; message: string }) =>
    call<{
      id: number
      taskId: string
      taskTitle: string
      category: string
      questionNumber: string | null
      message: string
      status: TaskIssueStatus
      createdAt: string
    }>('POST', '/api/task-issues', request),
  list: (filters: {
    taskId?: string
    category?: TaskIssueCategory | 'ALL'
    status?: TaskIssueStatus | 'ALL'
    page: number
    size?: number
  }) => {
    const params = new URLSearchParams({ page: String(filters.page), size: String(filters.size ?? 20) })
    if (filters.taskId) params.set('taskId', filters.taskId)
    if (filters.category && filters.category !== 'ALL') params.set('category', filters.category)
    if (filters.status && filters.status !== 'ALL') params.set('status', filters.status)
    return call<TaskIssuePage>('GET', `/api/admin/task-issues?${params}`)
  },
  changeStatus: (id: number, status: TaskIssueStatus) => call<TaskIssue>('PATCH', `/api/admin/task-issues/${id}/status`, { status }),
}

export type AttemptStatus = 'SOLVING' | 'FOLLOWUP' | 'SCORING' | 'DONE' | 'ERROR'

export type Attempt = {
  id: string
  taskId: string
  provider: string
  model: string
  startedAt: string
  submittedAt: string | null
  status: AttemptStatus
  error: string | null
  /** 이 응시의 대화에서 뽑은 후속 질문. 없거나 비면 과제 고정 질문(task.followUps)을 쓴다 */
  followUpQuestions?: string[] | null
  /** followUpQuestions 와 같은 순서의 종류, 가리킨 턴, 인용. 옛 응시나 생성 실패면 없거나 비어 있다 */
  followUpMeta?: FollowUpMeta[] | null
  /** 서버가 질문을 만드는 중이면 true (최대 8초). 서버가 응답을 늦추는 방식이면 안 온다 */
  followUpGenerating?: boolean
}

export type FollowUpKind = 'DECISION' | 'CHECK' | 'LIMIT'
export type FollowUpMeta = { kind: FollowUpKind; turn: number | null; quote: string | null; generated: boolean }

/** AI 답변 속 파일 수정 제안. status: PENDING 결정 전, APPLIED 적용, REJECTED 거절. applicable: 지금 파일에 적용할 수 있는지 */
export type EditProposal = {
  index: number
  path: string
  hunks: { search: string; replace: string }[]
  newFile: boolean
  status: 'PENDING' | 'APPLIED' | 'REJECTED'
  applicable: boolean
}

/** 질문 턴에 붙인 첨부(서버가 읽어 보낸 글자는 빼고 글자 수만 온다) */
export type TurnAttachment = { id: number; source: 'ATTEMPT_FILE' | 'TASK_FILE'; path: string; pages: string | null; chars: number }
export type Turn = { turn: number; role: 'user' | 'ai'; time: string; text: string; edits?: EditProposal[]; attachments?: TurnAttachment[] }

/** 질문에 붙였던 첨부의 원문: 그때 AI 에게 실제로 보낸 글자 */
export type AttachmentDetail = {
  id: number
  source: 'ATTEMPT_FILE' | 'TASK_FILE'
  path: string
  pages: string | null
  chars: number
  sentText: string
}

/** 이 응시 과제의 PDF 자료 (응시 파일로 복사되지 않아 파일 목록과 따로 온다) */
export type Material = { path: string; mimeType: string; sizeBytes: number; pages: number }

/** 복기 비교: 한 풀이에서 체크 하나의 결과. 그 풀이 리포트에 이 체크가 없으면 CheckDiff 의 a·b 가 null */
export type CheckSide = { status: CheckResult['status']; deducted: number; reason: string | null; evidence: string[] }
export type CheckDiff = {
  code: string
  label: string
  method: 'AUTO' | 'JUDGE'
  points: number
  a: CheckSide | null
  b: CheckSide | null
  changed: boolean
}
export type ItemDiff = { key: string; name: string; max: number; a: number | null; b: number | null; checks: CheckDiff[] }
export type AttemptCompare = { a: string; b: string; items: ItemDiff[] }

/**
 * 복기 비교의 파일 하나: base 는 과제 원본, a·b 는 두 풀이의 최종 내용. 그 파일이 없으면 null
 * (base 가 null 이면 풀이에서 새로 만든 파일). 원본·A·B 가 모두 같은 파일은 오지 않는다.
 */
export type FileDiff = { path: string; base: string | null; a: string | null; b: string | null }

/** 복기: 질문 하나를 보낸 순간의 체크포인트 (질문마다 하나, 이름은 응시자가 붙인다) */
export type Checkpoint = { checkpointId: number; turnNo: number; label: string | null; createdAt: string }

/** 채점 점수. 채점이 끝난(DONE) 응시만 있다 */
export type ItemScore = { key: string; name: string; max: number; score: number | null }
export type TreeScore = { total: number; max: number; items: ItemScore[] }

/** 복기 트리의 응시 한 건. 뿌리(원래 응시)만 parentAttemptId 가 null. score 는 채점 전이거나 이전 형식 리포트면 null */
export type TreeNode = {
  attemptId: string
  parentAttemptId: string | null
  forkedAtTurn: number | null
  forkedFromCheckpointId: number | null
  status: AttemptStatus
  startedAt: string
  score: TreeScore | null
}

export type EditDecision = { status: 'APPLIED' | 'REJECTED'; path: string; content: string | null }

export type AttemptView = {
  attempt: Attempt
  task: Task
  files: string[]
  /** 고칠 수 없는 파일(logs/·자료/ 규칙과 과제 지정). 없으면 경로 규칙만 쓴다 */
  readOnlyFiles?: string[]
  turns: Turn[]
  elapsedSeconds: number
  /** 지금 쓰는 언어와 고를 수 있는 언어(개발 과제). 언어판이 없으면 하나 */
  language?: TaskLanguage
  languages?: TaskLanguage[]
  chatMaxChars?: number
  /** 과제별 AI 제한(E6). 질문 수, 한 번에 붙일 파일 수, 한 번에 붙인 글자 합계. 서버가 과제에 제한이 없으면 전역 설정 값을 준다 */
  aiLimits?: AiLimits
}

export type AiLimits = { turns: number; maxAttach: number; contextChars: number }

export type CompileDiagnostic = { file: string; line: number; column: number; severity: 'error' | 'warning'; message: string }

export type RunResult = {
  compiled: boolean
  lines: string[]
  passed: number
  failed: number
  diagnostics?: CompileDiagnostic[]
  millis: number
}

export type BuildResult = { compiled: boolean; lines: string[]; diagnostics: CompileDiagnostic[]; millis: number }

/** 감점표의 체크 항목 하나 (pAIr-docs/평가/채점_기준표.md) */
export type CheckResult = {
  code: string
  label: string
  method: 'AUTO' | 'JUDGE'
  points: number
  deducted: number
  /**
   * 감점식: DEDUCTED 감점, PASSED 통과, SKIPPED 적용 안 함, NO_EVIDENCE 걸렸지만 근거가 없어 감점 안 함, SPLIT 두 채점 모델 판정이 엇갈려 절반 감점.
   * 가산식: AWARDED 보임(점수 받음), NOT_SHOWN 안 보임, PARTIAL 결과 일부 달성, SPLIT 엇갈려 부분 점수, NO_EVIDENCE 근거 없어 점수 없음, SKIPPED 해당 없음.
   * 가산식에서 deducted 는 못 받은 점수(큰 감점 S 는 깎은 점수)
   */
  status: 'DEDUCTED' | 'PASSED' | 'SKIPPED' | 'NO_EVIDENCE' | 'SPLIT' | 'AWARDED' | 'NOT_SHOWN' | 'PARTIAL'
  evidence: string[]
  reason: string | null
  judges?: JudgeView[]
}

export type JudgeView = { judge: string; model: string; violated: boolean; count: number; evidence: string[]; reason: string }

export type ReportItem = { key: string; name: string; max: number; score: number; checks: CheckResult[] }

export type ReportSummary = { strength: string; weakness: string; next: string }

export type Report = {
  /** 2 = 감점식. 그 아래는 이전 형식이라 다시 채점해야 한다. */
  version?: number
  /** 채점 방식. 'additive' 가산식, 'deduct' 감점식. 칸이 없으면 체크 상태로 알아낸다(data/reportFields.ts) */
  scheme?: 'additive' | 'deduct' | null
  /** 숨은 사례 설명(자가진단에 보여 줌). 백엔드가 주면 */
  hiddenTestsNote?: string | null
  total: number
  max: number
  attemptId: string
  taskId: string
  taskTitle: string
  taskType: TaskType
  assistant: string
  judgeModel: string
  startedAt: string
  submittedAt: string
  durationSec: number | null
  chatTurns: number
  firstValidMinutes: number | null
  items: ReportItem[]
  questions?: QuestionResults | null
  summary?: ReportSummary | null
  notes: string[]
  hiddenTests?: { name: string; passed: boolean }[]
  r2KeyTurns?: { turn: number; adoption: number; verdicts: { replay: number; same: boolean; reason: string }[] }[]
  /** judge_claude, judge_openai 는 model, cachedInput 도 있음 */
  tokens: Record<string, { input: number; output: number; model?: string; cachedInput?: number }>
  transcript: Turn[]
}

/** 자가진단 리포트의 코칭. 칸마다 없을 수 있어서 화면은 있는 칸만 그린다 */
export type CoachingTask = { code: string; title: string; track: string; minutes: number; origin?: string | null }
export type CoachingGrow = { competency: string; reason: string; practice?: string[]; tasks?: CoachingTask[] }
export type CoachingItem = { competency: string; did?: string; why?: string; next?: string }
export type CoachingRating = { before: number; after: number; tier: TierName | null; tierBefore: TierName | null }
export type CoachingHistory = { attemptId: string; taskTitle: string; finishedAt: string; scores: Record<string, number> }
export type Coaching = {
  grow?: CoachingGrow[] | null
  items?: CoachingItem[] | null
  rating?: CoachingRating | null
  history?: CoachingHistory[] | null
}

/** 콘솔 실전 리포트의 평가. 자가진단이면 null */
export type EvaluationEvidence = { turn: number; quote: string }
export type EvaluationItem = {
  competency: string
  score: number
  max: number
  evidence?: EvaluationEvidence[]
  agreement?: 'AGREE' | 'SPLIT'
}
export type Evaluation = {
  total: number
  percentile?: number | null
  rank?: number | null
  of?: number | null
  focus?: { key: string; label: string; competencies: string[] } | null
  focusScores?: Record<string, number> | null
  strengths?: string[] | null
  risks?: string[] | null
  items?: EvaluationItem[] | null
  hiddenFlawCaught?: boolean | null
  proctor?: { total: number; byType: Record<string, number> } | null
  timeUsedSec?: number | null
  timeLimitSec?: number | null
  autoSubmitted?: boolean | null
}

/** 실전 응시자에게 회차가 켠 경우에만 오는 역량별 강점 요약 */
export type CandidateSummary = { summary: { competency: string; strength: string }[] }

export type ReportResponse = {
  status: AttemptStatus
  error: string | null
  report: Report | null
  taskCode?: string
  coaching?: Coaching | null
  evaluation?: Evaluation | null
  /** 객관식·단답형 문항 점수. 백엔드는 report 안이 아니라 응답 최상위에 둔다 */
  questions?: QuestionResults | null
  /** 리포트에 질문하기. 칸이 없거나 enabled 가 false 면 질문 칸을 보이지 않는다. creditCost 가 숫자면 크레딧 차감, null 이면 무료 */
  reportAsk?: { enabled: boolean; creditCost: number | null } | null
}

/** source: scores(채점 결과) 또는 task(과제). quote 는 그 출처 글에서 글자 그대로 확인된 문구 */
export type ReportAskCitation = { source: string; quote: string }
export type ReportAskResponse = {
  status: 'ANSWERED' | 'NO_EVIDENCE' | 'FAILED'
  answer: string
  citations: ReportAskCitation[]
  reason?: string | null
  creditsCharged?: number
  balance?: number | null
}

export class ApiError extends Error {
  status?: number
  /** 서버가 준 오류 코드(예: INSUFFICIENT_CREDIT) */
  code?: string
  /** 오류 응답 본문(예: 409 ACTIVE_PARTICIPANTS 의 code·activeParticipants) */
  body?: unknown
}

/**
 * 로그인 정보 헤더. 로그인 토큰이 있으면 Authorization: Bearer 로 보낸다(백엔드 /api/auth 로그인).
 * 개발용 X-Pair-* 헤더는 보내지 않는다: 백엔드가 헤더 방식으로 잘못 켜져도 화면이 그 헤더로 관리자 행세를 하지 않게.
 */
export function getAuthHeaders(): Record<string, string> {
  const token = readAuthSession()?.token
  return token ? { Authorization: `Bearer ${token}` } : {}
}

/** 실전 응시 요청에 붙이는 초대 토큰. 응시자는 로그인하지 않으므로 서버가 이 값으로 응시의 주인을 확인한다 */
export function inviteHeaders(url: string): Record<string, string> {
  const id = /^\/api\/attempts\/([^/?]+)/.exec(url)?.[1]
  const invite = id ? inviteForAttempt(decodeURIComponent(id)) : null
  return invite ? { 'X-Pair-Invite': invite } : {}
}

/** 서버에 닿지 못했을 때 응시자에게 보여 주는 문구(개발자용 안내는 넣지 않는다) */
export const CONNECT_ERROR_MESSAGE = '서버에 연결할 수 없습니다. 인터넷 연결을 확인하고 잠시 뒤 다시 시도해 주세요.'

const messageOf = (data: unknown): string | undefined =>
  typeof data === 'object' && data !== null && 'message' in data && typeof data.message === 'string' && data.message
    ? data.message
    : undefined

/** 서버 오류 응답에서 ApiError 를 만든다. message·code 는 서버 본문에서, status 와 body 는 그대로 보존한다 */
export function apiErrorFrom(status: number, data: unknown, fallback?: string): ApiError {
  const err = new ApiError(messageOf(data) ?? fallback ?? `요청 실패 (${status})`)
  err.status = status
  if (typeof data === 'object' && data !== null && 'code' in data && typeof data.code === 'string') err.code = data.code
  err.body = data
  return err
}

/**
 * 응답 본문을 안전하게 읽는다(모든 JSON 클라이언트의 공통 처리).
 * 빈 본문(204 포함)은 null, JSON 이 아닌 본문(프록시의 HTML 502·504·413 등)은 status 를 담은 오류로 바꾼다.
 */
export async function readResponse<T>(res: Response): Promise<T> {
  const text = await res.text()
  let data: unknown = null
  let valid = true
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      valid = false
    }
  }
  if (!res.ok) throw apiErrorFrom(res.status, valid ? data : null)
  if (!valid) {
    const err = new ApiError(`서버 응답이 올바르지 않습니다 (${res.status}).`)
    err.status = res.status
    throw err
  }
  return data as T
}

export async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await authenticatedFetch(url, {
      method,
      headers: { ...getAuthHeaders(), ...inviteHeaders(url), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    if (error instanceof AuthRequestError) throw error
    throw new ApiError(CONNECT_ERROR_MESSAGE)
  }
  return readResponse<T>(res)
}

const enc = encodeURIComponent

export type AttemptSummary = {
  id: string
  taskId: string
  taskTitle: string
  taskType: TaskType
  startedAt: string
  status: AttemptStatus
  total?: number | null
  legacyReport?: boolean
  /** 시작만 하고 아무것도 안 한 응시. list(true) 로 부를 때만 온다 */
  empty?: boolean
  /** 개발 과제를 푼 언어. 없으면 과제 기준 언어 */
  language?: TaskLanguage | null
  /** 채점이 끝난 응시의 역량별 점수(역량 key 로 온다. 배점은 역량마다 다르다) */
  usage?: number | null
  control?: number | null
  decomposition?: number | null
  delegation?: number | null
  delivery?: number | null
  potential?: number | null
}

/** MMR 티어 (위에서부터) */
export type TierName = 'CHALLENGER' | 'MASTER' | 'DIAMOND' | 'PLATINUM' | 'GOLD' | 'SILVER' | 'BRONZE'
/** RANKED 티어 있음 / PLACEMENT 배치 중 / INACTIVE 이번 시즌 반영 없음 / NONE 아직 기록 없음 */
export type RankStatus = 'RANKED' | 'PLACEMENT' | 'INACTIVE' | 'NONE'
export type RankingEntry = {
  rank: number
  nickname: string
  tier: TierName | null
  status: RankStatus
  mmr: number
  ratedCount: number
  me: boolean
}
/** 내 기록: mmr 이 null 이면 아직 반영된 응시가 없다. tier·topPercent 는 비공개·배치 중이어도 지금 경계값에 대어 본 참고값 */
export type RankingMe = {
  nickname: string | null
  rankingPublic: boolean
  mmr: number | null
  ratedCount: number
  placementNeeded: number
  seasonRatedCount: number
  status: RankStatus
  tier: TierName | null
  topPercent: number | null
  rank: number | null
}
/** MMR 랭킹 (GET /api/rankings). 목록은 랭킹 공개 동의자만 */
export type RankingPage = {
  season: { id: number; startsAt: string | null; endsAt: string }
  population: number
  me: RankingMe | null
  entries: RankingEntry[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  /** 시즌이 끝날 때 티어별 보상 크레딧(순위가 있는 사람만). 옛 서버는 보내지 않는다 */
  tierRewards?: Partial<Record<TierName, number>>
}

/** 응시 하나의 MMR 변화 (리포트 카드). APPLIED 일 때만 점수·전후 MMR 이 있다. expected 는 기대 점수(0~100) */
export type AttemptRating = {
  status: 'APPLIED' | 'PENDING' | 'RETAKE' | 'REVIEW' | 'NOT_RATED'
  score: number | null
  expected: number | null
  before: number | null
  after: number | null
  delta: number | null
  k: number | null
  placementCount: number | null
  placementNeeded: number
  seasonId: number | null
}

/** 과제별 최고점 랭킹 (GET /api/tasks/{taskId}/ranking). 이번 시즌 채점된 그 과제 응시(재응시·복기 포함) 중 사람마다 최고점 */
export type TaskRankingPage = {
  taskId: string
  title: string
  season: RankingPage['season']
  participants: number
  /** 이번 시즌 이 과제 점수가 없으면 null. rank 는 비공개면 null, topPercent 는 그때 참고값 */
  me: {
    best: number
    attempts: number
    reviews: number
    achievedAt: string
    rankingPublic: boolean
    rank: number | null
    topPercent: number | null
  } | null
  entries: { rank: number; nickname: string; best: number; reviews: number; achievedAt: string; me: boolean }[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

/** 끝난 시즌 하나 (GET /api/rankings/seasons) */
export type SeasonSummary = { id: number; startsAt: string; endsAt: string; participants: number }
/** 끝난 시즌의 최종 순위 (GET /api/rankings/seasons/{season}). me 는 그 시즌에 반영된 응시가 없으면 null, tier 는 배치 중이면 null */
export type SeasonRankingPage = {
  season: RankingPage['season']
  participants: number
  me: { mmr: number; tier: TierName | null; rank: number | null; ratedCount: number; rewardCredits?: number | null } | null
  entries: { rank: number; nickname: string; tier: TierName | null; mmr: number; ratedCount: number; me: boolean }[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

/**
 * 추천 과제 하나 (GET /api/recommendations/tasks). RESUME 풀던 응시 이어서 / NEW 처음 풀 과제(예상 약 60점) / RETRY 다 풀었을 때 최고점 올리기.
 * expectedScore 는 내 MMR 로 예상하는 점수(0~100), people 은 응시하고 채점까지 받은 사람 수
 */
export type TaskRecommendation = {
  taskId: string
  title: string
  track: TaskType
  minutes: number
  reason: 'RESUME' | 'NEW' | 'RETRY'
  expectedScore: number
  averageScore: number | null
  people: number
  attemptId: string | null
  bestScore: number | null
}

/** 과제 별점 (리포트에서 주는 1~5점). status: RATABLE 줄 수 있음 / PENDING 채점 전 / NOT_ELIGIBLE 대상 아님(실전·기업·복기 분기 등) */
export type TaskStarState = { status: 'RATABLE' | 'PENDING' | 'NOT_ELIGIBLE'; myStars: number | null }
/** 별점 팝업: 점수 구간 5개(0~19, 20~39, 40~59, 60~79, 80~100)별 평균 별점. 사람이 없는 구간의 average 는 null */
export type TaskStarBucket = { from: number; to: number; count: number; average: number | null }
export type TaskStarDetail = { count: number; average: number | null; buckets: TaskStarBucket[] }

export const api = {
  attemptStars: (id: string) => call<TaskStarState>('GET', `/api/attempts/${enc(id)}/stars`),
  rateTask: (id: string, stars: number) => call<TaskStarState>('POST', `/api/attempts/${enc(id)}/stars`, { stars }),
  taskStars: (taskId: string) => call<TaskStarDetail>('GET', `/api/tasks/${enc(taskId)}/stars`),
  recommendations: (limit = 3) => call<TaskRecommendation[]>('GET', `/api/recommendations/tasks?limit=${limit}`),
  taskRanking: (taskId: string, page = 0, size = 50, season?: number) =>
    call<TaskRankingPage>('GET', `/api/tasks/${enc(taskId)}/ranking?page=${page}&size=${size}${season != null ? `&season=${season}` : ''}`),
  rankingSeasons: () => call<SeasonSummary[]>('GET', '/api/rankings/seasons'),
  seasonRanking: (season: number, page = 0, size = 50) =>
    call<SeasonRankingPage>('GET', `/api/rankings/seasons/${season}?page=${page}&size=${size}`),
  attemptRating: (id: string) => call<AttemptRating>('GET', `/api/attempts/${enc(id)}/rating`),
  rankings: (page = 0, size = 50) => call<RankingPage>('GET', `/api/rankings?page=${page}&size=${size}`),
  list: (includeEmpty = false) => call<AttemptSummary[]>('GET', `/api/attempts${includeEmpty ? '?includeEmpty=true' : ''}`),
  taskIdFor: (track: TaskType) => (track === 'biz' ? 'pricing-plan' : 'order-deadlock'),
  start: (taskId: string) => call<{ attemptId: string }>('POST', '/api/attempts', { taskId }),
  /** 복기에서 제출하지 않은 풀이 삭제 (크레딧은 돌려받지 않는다) */
  deleteAttempt: (id: string) => call<{ deleted: boolean }>('DELETE', `/api/attempts/${enc(id)}`),
  attempt: (id: string) => call<AttemptView>('GET', `/api/attempts/${enc(id)}`),
  /** 풀이 중 언어 바꾸기. 작업 파일은 그 언어판의 시작 파일로 초기화된다 */
  changeLanguage: (id: string, language: TaskLanguage) =>
    call<{ taskId: string; language: TaskLanguage; languages: TaskLanguage[] }>('POST', `/api/attempts/${enc(id)}/language`, { language }),
  /** 자가진단 응시 화면이 보이는 동안 30초마다 보내는 신호. 화면을 보고 푼 시간(자리 비운 시간 제외)을 돌려받는다 */
  active: (id: string) => call<{ elapsedSeconds: number }>('POST', `/api/attempts/${enc(id)}/active`),
  materials: (id: string) => call<Material[]>('GET', `/api/attempts/${enc(id)}/materials`),
  attachment: (id: string, attachmentId: number) => call<AttachmentDetail>('GET', `/api/attempts/${enc(id)}/attachments/${attachmentId}`),
  file: (id: string, path: string) => call<{ path: string; content: string }>('GET', `/api/attempts/${enc(id)}/file?path=${enc(path)}`),
  save: (id: string, path: string, content: string) =>
    call<{ saved: boolean }>('PUT', `/api/attempts/${enc(id)}/file?path=${enc(path)}`, { content }),
  build: (id: string) => call<BuildResult>('POST', `/api/attempts/${enc(id)}/build`),
  run: (id: string, cases?: string[]) => call<RunResult>('POST', `/api/attempts/${enc(id)}/run`, cases ? { cases } : undefined),
  /** 입력 중인 코드의 오류. files 는 저장 전 내용, 서버에 저장된 나머지 파일과 합쳐 분석한다. null 은 서버가 바빠 이번엔 분석하지 못했다는 뜻 */
  diagnostics: (id: string, files: Record<string, string>) =>
    call<{ diagnostics: CompileDiagnostic[] } | null>('POST', `/api/attempts/${enc(id)}/diagnostics`, { files }),
  /** 커서(offset, path 파일 안의 글자 위치) 앞 "식." 의 멤버 자동 완성 */
  complete: (id: string, files: Record<string, string>, path: string, offset: number) =>
    call<{ items: CompletionItem[] }>('POST', `/api/attempts/${enc(id)}/complete`, { files, path, offset }),
  /** 커서 위치 이름의 정의. 작업 파일 안에 없으면 definition 이 null */
  definition: (id: string, files: Record<string, string>, path: string, offset: number) =>
    call<{ definition: DefinitionTarget | null }>('POST', `/api/attempts/${enc(id)}/definition`, { files, path, offset }),
  chat: (id: string, message: string) => call<Turn[]>('POST', `/api/attempts/${enc(id)}/chat`, { message }),
  decideEdit: (id: string, turn: number, index: number, action: 'apply' | 'reject') =>
    call<EditDecision>('POST', `/api/attempts/${enc(id)}/edits`, { turn, index, action }),
  submit: (id: string) => call<Attempt>('POST', `/api/attempts/${enc(id)}/submit`),
  followUps: (id: string, answers: string[]) => call<Attempt>('POST', `/api/attempts/${enc(id)}/followups`, { answers }),
  rescore: (id: string) => call<Attempt>('POST', `/api/attempts/${enc(id)}/rescore`),
  report: (id: string) => call<ReportResponse>('GET', `/api/attempts/${enc(id)}/report`),
  /** 실전 응시자 본인용 강점 요약. 채점 전 409, 회차가 꺼 둔 경우 403 */
  candidateSummary: (id: string) => call<CandidateSummary>('GET', `/api/attempts/${enc(id)}/summary`),
  reportAsk: (id: string, question: string) => call<ReportAskResponse>('POST', `/api/attempts/${enc(id)}/report/ask`, { question }),
  checkpoints: (id: string) => call<Checkpoint[]>('GET', `/api/attempts/${enc(id)}/checkpoints`),
  replayTree: (id: string) => call<TreeNode[]>('GET', `/api/attempts/${enc(id)}/tree`),
  /** 과제 원본과 두 풀이의 최종 코드를 받는다. 원본·A·B 가 모두 같은 파일은 빠진다 (코드 변경 비교용, 내 풀이만) */
  compareFiles: (a: string, b: string) => call<FileDiff[]>('GET', `/api/attempts/${enc(a)}/compare/files?with=${enc(b)}`),
  /** 두 풀이의 감점 근거를 항목·체크별로 나란히 받는다 (채점이 끝난 내 풀이만) */
  compareAttempts: (a: string, b: string) => call<AttemptCompare>('GET', `/api/attempts/${enc(a)}/compare?with=${enc(b)}`),
  /** 체크포인트에서 갈라진 새 응시를 만든다 (크레딧 차감, 부족하면 402). 새 응시 ID 를 돌려준다 */
  rollback: (checkpointId: number) => call<{ attemptId: string }>('POST', `/api/checkpoints/${checkpointId}/rollback`),
  /** 자가진단 과제 목록 (응시자용). 직군을 주면 그 직군만 */
  taskList: (track?: TaskType) => call<TaskSummary[]>('GET', `/api/tasks${track ? `?track=${track}` : ''}`),
  /** 과제 정의 (설명·요구사항 등 상세) */
  task: (taskId: string) => call<Task>('GET', `/api/tasks/${enc(taskId)}`),
}

/**
 * 채팅 스트리밍: 답변 글자가 오는 대로 onDelta 로 넘기고, 끝나면 저장된 새 턴 2개(질문, 답변)를 돌려준다.
 * 서버는 Server-Sent Events(delta, done, error)로 보낸다.
 */
export async function chatStream(
  id: string,
  message: string,
  onDelta: (t: string) => void,
  attachments: { source: string; path: string; pages?: string }[] = [],
): Promise<Turn[]> {
  let res: Response
  try {
    const url = `/api/attempts/${enc(id)}/chat/stream`
    res = await authenticatedFetch(url, {
      method: 'POST',
      headers: { ...getAuthHeaders(), ...inviteHeaders(url), 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({ message, attachments }),
    })
  } catch (error) {
    if (error instanceof AuthRequestError) throw error
    throw new ApiError(CONNECT_ERROR_MESSAGE)
  }
  if (!res.ok || !res.body) {
    const text = await res.text()
    let data: unknown = null
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      /* JSON 이 아닌 본문(HTML 오류 페이지)은 상태 코드로만 알린다 */
    }
    throw apiErrorFrom(res.status, data)
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf = (buf + decoder.decode(value, { stream: true })).replace(/\r\n/g, '\n')
    let cut: number
    while ((cut = buf.indexOf('\n\n')) >= 0) {
      const block = buf.slice(0, cut)
      buf = buf.slice(cut + 2)
      let event = 'message'
      const data: string[] = []
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) event = line.slice(6).trim()
        else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''))
      }
      if (!data.length) continue
      const raw = data.join('\n')
      if (event === 'error') {
        let payload: unknown
        try {
          payload = JSON.parse(raw)
        } catch {
          throw new ApiError(raw || 'AI 응답 중 오류가 발생했습니다.')
        }
        const message =
          typeof payload === 'string'
            ? payload
            : typeof payload === 'object' && payload !== null && 'message' in payload && typeof payload.message === 'string'
              ? payload.message
              : 'AI 응답 중 오류가 발생했습니다.'
        const failure = new ApiError(message)
        if (typeof payload === 'object' && payload !== null && 'code' in payload && typeof payload.code === 'string') {
          failure.code = payload.code
        }
        throw failure
      }
      const payload = JSON.parse(raw)
      if (event === 'delta') onDelta(payload.t as string)
      else if (event === 'done') return payload as Turn[]
    }
  }
  throw new ApiError('AI 답변을 끝까지 받지 못했습니다. 다시 보내 주세요.')
}

export type GraderCheckInfo = {
  key: string
  code: string
  item: string
  itemName: string
  track: 'all' | 'dev' | 'biz'
  method: 'AUTO' | 'JUDGE'
  label: string
  defaultPoints: number
  defaultHint: string | null
  pointsEditable: boolean
}

export type GraderRubric = {
  items: { key: string; name: string; max: number }[]
  checks: GraderCheckInfo[]
  defaults: { judgeRepeat: number; parallel: number }
}

export type PromptVersionRow = {
  id: string
  name: string
  note: string
  createdAt: string
  parent: string | null
  active: boolean
  legacy?: boolean
}

export type PromptVersion = {
  id: string
  name: string
  note: string
  createdAt: string
  parent: string | null
  /** true 이면 12-08에 쓰지 않기로 한 옛 감점식 버전(기록용) */
  legacy?: boolean
  judgeSystem: string
  checks: Record<string, { hint: string | null; points: number }>
}

export type GraderSource = 'sample' | 'mine'
export type GraderAttempt = {
  source: GraderSource
  id: string
  label: string | null
  taskId: string
  taskTitle: string
  taskType: TaskType
  startedAt: string
  total: number | null
  chatTurns: number
}
export type GraderRef = { source: GraderSource; id: string }
export type GraderMode = 'api' | 'batch'
export type GraderRunRequest = {
  attempts: GraderRef[]
  versionId: string
  count: number
  judgeRepeat: number
  mode: GraderMode
  batchWaitMinutes: number
}
export type GraderEstimate = {
  scorings: number
  usd: number
  minutes: number
  attempts: { source: GraderSource; id: string; usdPerScoring: number; basis: 'report' | 'task' | 'default' }[]
}
export type GraderRunStatus = 'RUNNING' | 'DONE' | 'CANCELLED' | 'INTERRUPTED'
export type GraderRun = {
  id: string
  createdAt: string
  finishedAt: string | null
  versionId: string
  versionName: string
  attempts: GraderAttempt[]
  count: number
  judgeRepeat: number
  status: GraderRunStatus
  done: number
  failed: number
  total: number
  estimateUsd: number
  actualUsd: number
  errors: string[]
  /** api: 바로 호출, batch: 배치 API (예전 기록은 null) */
  mode: GraderMode | null
  phase: string | null
}
export type GraderCheckSummary = {
  code: string
  item: string
  method: 'AUTO' | 'JUDGE'
  points: number
  deducted: number
  status: CheckResult['status']
  judges: { judge: string; model: string; violated: boolean }[]
}
export type GraderResult = {
  file: string
  source: GraderSource
  attemptId: string
  n: number
  total: number
  items: Record<string, number>
  checks: GraderCheckSummary[]
}

export const grader = {
  rubric: () => call<GraderRubric>('GET', '/api/grader/rubric'),
  versions: () => call<PromptVersionRow[]>('GET', '/api/grader/versions'),
  version: (id: string) => call<PromptVersion>('GET', `/api/grader/versions/${enc(id)}`),
  createVersion: (v: Omit<PromptVersion, 'id' | 'createdAt'>) => call<PromptVersion>('POST', '/api/grader/versions', v),
  setActive: (id: string) => call<{ active: string }>('PUT', '/api/grader/active', { id }),
  attempts: () => call<GraderAttempt[]>('GET', '/api/grader/attempts'),
  estimate: (req: GraderRunRequest) => call<GraderEstimate>('POST', '/api/grader/estimate', req),
  start: (req: GraderRunRequest) => call<GraderRun>('POST', '/api/grader/runs', req),
  runs: () => call<GraderRun[]>('GET', '/api/grader/runs'),
  run: (id: string) => call<{ meta: GraderRun; results: GraderResult[] }>('GET', `/api/grader/runs/${enc(id)}`),
  cancel: (id: string) => call<GraderRun>('POST', `/api/grader/runs/${enc(id)}/cancel`),
  result: (id: string, file: string) => call<Report>('GET', `/api/grader/runs/${enc(id)}/results/${enc(file)}`),
  /** 결과 파일을 내려받는다. 관리자 로그인 헤더가 필요해 링크(<a href>) 대신 fetch 로 받는다 */
  downloadExport: async (id: string) => {
    const data = await call<unknown>('GET', `/api/grader/runs/${enc(id)}/export`)
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `grader-run-${id}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  },
}

/** 응시 PDF 자료를 로그인 헤더로 받아 브라우저 URL 로 바꾼다 (쓴 뒤 URL.revokeObjectURL) */
export async function materialBlobUrl(id: string, path: string): Promise<string> {
  const url = `/api/attempts/${enc(id)}/materials/file?path=${encodeURIComponent(path)}`
  const res = await authenticatedFetch(url, { headers: { ...getAuthHeaders(), ...inviteHeaders(url) } })
  if (!res.ok) throw new ApiError(`자료 파일을 받지 못했습니다 (${res.status})`)
  return URL.createObjectURL(await res.blob())
}
