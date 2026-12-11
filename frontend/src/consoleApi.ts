// 응답 타입은 백엔드 ExamDtos, SessionResultService, TaskConsoleService 의 record 와 같은 모양이다.
import { ApiError, call, getAuthHeaders, type Task, type TaskLanguage, type TaskVariant } from './api'
import { authenticatedFetch, AuthRequestError } from './auth/authApi'
import type { ServerCheck } from './proctor/core/serverCheck'
import type { DetectionBox, FaceDet, ShoulderDet } from './pages/console/evidenceView'
import type { ComposeFormat, ComposeSlotResponse, ComposeTask } from './data/composeSlots'
import type { Exposure } from './data/taskExposure'

const enc = encodeURIComponent

export type Phase = 'UPCOMING' | 'LIVE' | 'ENDED' | 'CANCELED'
export type InviteStatus = 'PENDING' | 'SENT' | 'FAILED'
export type EventSource = 'BROWSER' | 'PC_CAM' | 'PHONE_CAM' | 'SCREEN' | 'SERVER'
export type EventReview = 'OK' | 'SUSPECT'
export type EventType =
  | 'TAB_HIDDEN'
  | 'WINDOW_BLUR'
  | 'MOUSE_LEAVE'
  | 'PASTE'
  | 'FULLSCREEN_EXIT'
  | 'NO_FACE'
  | 'MULTI_FACE'
  | 'HEAD_TURN'
  | 'HEAD_DOWN'
  | 'GAZE_AWAY'
  | 'TORSO_SHIFT'
  | 'TORSO_TURN'
  | 'HAND_MISSING'
  | 'HAND_MOVED'
  | 'ARM_MOVE'
  | 'PHONE'
  | 'EXTRA_SCREEN'
  | 'BOOK'
  | 'PHONE_DISCONNECTED'
  | 'CONNECTION_LOST'
  | 'LINK_EXPIRED'
  | 'LINK_RESTORED'
  | 'SCREEN_STOPPED'
  | 'SCREEN_PARTIAL'
  | 'SCREEN_RESTARTED'
  // 서버 추론 감독이 새로 만드는 유형 (백엔드가 추가한 뒤에 온다. 모르는 유형이 와도 화면은 깨지지 않는다: ProctorPanel·EVENT_LABEL 기본값)
  | 'HANDS_OUT'
  | 'HAND_OUT_ONE'
  | 'TABLET'
  | 'NOTE'
  | 'SMARTWATCH'
  | 'PHONE_MOVED'
  | 'SUPERVISION_PAUSED'

export type SessionSummary = {
  id: number
  companyId: number
  /** 회사 이름. 화면에는 회사 번호(companyId) 대신 이것만 보여 준다. 옛 서버는 보내지 않는다 */
  companyName?: string | null
  title: string
  startsAt: string
  endsAt: string
  proctoring: boolean
  /** 서버 추론 감독 회차 (없으면 옛 방식) */
  serverVision?: boolean
  /** 채점 방식 (옛 서버는 보내지 않는다 → 배치) */
  scoringMode?: 'BATCH' | 'IMMEDIATE'
  /** 빠른 구성에서 고른 중점 key (BALANCE 등). 없으면 직접 고른 회차 */
  focus?: string | null
  /** 응시자에게 결과 요약(역량별 강점 한 줄)을 보여 줄지. 옛 서버는 보내지 않는다 → 끔 */
  candidateSummaryVisible?: boolean
  phase: Phase
  taskIds: string[]
  participants: number
  entered: number
  submitted: number
  canceledAt: string | null
  unreviewedEvents: number
  createdAt: string
}

export type ParticipantView = {
  id: number
  name: string
  email: string
  inviteStatus: InviteStatus
  inviteError: string | null
  invitedAt: string
  remindedAt: string | null
  enteredAt: string | null
  startedAt: string | null
  submittedAt: string | null
  attempts: Record<string, string>
  /** 연결 유예(5분)를 넘겨 입장 링크가 만료됨 (진행 중인 시험에서만). 콘솔의 "링크 복구" 버튼 조건 */
  linkExpired: boolean
}

/** 환경 점검 결과의 출처: LIVE 입장 대기 중 진행 상태, SAVED 동의와 함께 저장된 결과 */
export type EnvCheckSourceKind = 'LIVE' | 'SAVED'
export type EnvCheckView = { source: EnvCheckSourceKind; updatedAt: string; result: unknown }
/** 환경 점검 사진 한 장 (귀 왼쪽·오른쪽, 손목). deleted: 보관 기간이 지나 파일을 지움 */
export type EnvCheckPhotoView = {
  id: number
  participantId: number
  stage: 'EAR_LEFT' | 'EAR_RIGHT' | 'WRIST' | 'PHONE_SETUP'
  sizeBytes: number
  capturedAt: string
  deleted: boolean
}
/** 환경 점검에서 실패한 항목이 있는데도 입장한 응시자. noticeSent: 담당자가 안내 메시지를 한 번이라도 보냈는지 */
export type EnvCheckFailureView = {
  participantId: number
  name: string
  email: string
  enteredAt: string
  checkedAt: string
  /** channel: 실패가 난 점검 채널. 이전 버전 서버는 보내지 않는다 */
  failed: { id: string; label: string; detail: string; channel?: 'WEBCAM' | 'PHONE' }[]
  noticeSent: boolean
}
/** 응시자에게 보낸 안내 메시지. readAt 이 null 이면 아직 확인하지 않음 */
export type NoticeView = { id: number; message: string; sentAt: string; readAt: string | null }

export type SessionDetail = {
  session: SessionSummary
  serverNow: string
  closedAt: string | null
  participants: ParticipantView[]
}

/** companyId 는 관리자만 넣는다 (기업 회원은 로그인한 회사로 정해진다) */
export type SessionRequest = {
  companyId?: number
  title: string
  startsAt: string
  endsAt: string
  proctoring: boolean
  taskIds: string[]
  /** 서버 추론 감독. 빼면 백엔드가 기존 값을 유지한다 */
  serverVision?: boolean
  /** 채점 방식. 빼면 새 회차는 BATCH, 고칠 때는 기존 값을 유지한다 */
  scoringMode?: 'BATCH' | 'IMMEDIATE'
  /** 빠른 구성의 중점 key. 직접 고른 회차는 보내지 않는다 */
  focus?: string
  /** 응시자에게 결과 요약 보여 주기. 빼면 새 회차는 꺼짐, 고칠 때는 기존 값을 유지한다 */
  candidateSummaryVisible?: boolean
}

export type ParticipantInput = { name: string; email: string }
export type Rejected = { line: number; name: string; email: string; reason: string }
export type AddParticipantsResult = { added: number; rejected: Rejected[] }

export type ProctorEventView = {
  id: number
  participantId: number
  type: EventType
  source: EventSource
  startedAt: string
  durationMs: number
  confidence: number | null
  detail: string | null
  /** null 사진 없음, ok 있음, deleted 보관 기간이 지나 지움 */
  snapshot: 'ok' | 'deleted' | null
  snapshotBytes: number
  /** 사진이 없는 카메라 이벤트의 사유. LIMIT_EXCEEDED 서버 사진 상한 초과, UPLOAD_FAILED 업로드 실패. 사진이 있거나 삭제됐거나 브라우저 이벤트면 null (옛 서버는 없음) */
  snapshotMissing?: 'LIMIT_EXCEEDED' | 'UPLOAD_FAILED' | null
  review: EventReview | null
  reviewNote: string | null
  reviewedBy: number | null
  reviewedAt: string | null
  /** 서버 재확인 상태. 영상 이벤트(PC_CAM·PHONE_CAM)에만 오고, 백엔드가 구현하기 전에는 없다 */
  serverCheck?: ServerCheck | null
  serverCheckedAt?: string | null
}

export type ResultState = 'NOT_ENTERED' | 'WAITING' | 'SOLVING' | 'SUBMITTED'
export type ResultRow = {
  rank: number
  participantId: number
  name: string
  email: string
  state: ResultState
  enteredAt: string | null
  startedAt: string | null
  submittedAt: string | null
  score: number | null
  maxScore: number | null
  items: Record<string, number> | null
  events: Partial<Record<EventType, number>>
}
export type SessionResult = {
  sessionId: number
  title: string
  phase: Phase
  participants: number
  started: number
  submitted: number
  scored: number
  average: number | null
  distribution: { from: number; to: number; count: number }[]
  itemAverages: Record<string, number>
  topItemAverages: Record<string, number>
  bottomItemAverages: Record<string, number>
  eventTotals: Partial<Record<EventType, number>>
  metrics: { autoSubmitLagMs: number | null; snapshotBytes: number; videoBytesEstimate: number; savedRatio: number | null }
  rows: ResultRow[]
}

/** CLOSED: 목록에만 보이고 응시 막힘 (ERD tasks.status) */
export type TaskPublicationStatus = 'HIDDEN' | 'OPEN' | 'CLOSED'
/** SELF 자가진단 / LIVE 기업 실전(회차에 거는 과제) */
export type TaskUsage = 'SELF' | 'LIVE'
export type ConsoleTaskSummary = {
  id: string
  type: string
  title: string
  minutes: number
  usage: TaskUsage
  /** 실전 복사본이면 원본(자가진단) 과제 ID */
  parentId: string | null
  /** 실전에서 은퇴해 옮겨 온 과제면 원래 실전 과제 code (없을 수 있다) */
  originTaskCode?: string | null
  status: TaskPublicationStatus
  publishedAt: string | null
  updatedAt: string | null
  /** DEV | BIZ (없으면 type 으로 판단) */
  track?: 'DEV' | 'BIZ' | null
  difficulty?: string | null
  /** 과제 형태 키 (incident, planning …) 또는 직무 이름 */
  category?: string | null
  summary?: string | null
  createdAt?: string | null
  generated?: boolean | null
  /** AI 생성 자동 확인을 모두 통과했는지. AI 생성이 아니면 null */
  checksOk?: boolean | null
  /** 이 과제가 특히 보는 역량 key 0~2개 (data/dashboard.ts STATS). 백엔드가 안 보내면 없다 */
  competencies?: string[] | null
  /** 개발 과제의 언어(기준 과제 Java 가 먼저). 백엔드가 안 보내면 없고, 목록을 받을 때 code 접미사로 채운다 */
  languages?: TaskLanguage[] | null
  /** 언어판 과제 code(기준 과제 줄에만) */
  variants?: string[] | null
  /** 과제 형식 CODE 코드 / DOC 문서(기획안과 문항이 한 과제). 옛 서버는 보내지 않는다 */
  format?: ComposeFormat | null
  /** 다른 회사가 이 과제를 쓴 횟수 (회차 고르기 노출 표시) */
  otherCompanyUses?: number | null
  /** 우리 회사가 이미 쓴 과제인지 */
  usedByMyCompany?: boolean | null
  /** 노출 단계 LOW/WARN/HIGH 와 이 과제를 쓴 회사 수. 옛 서버는 보내지 않는다 */
  exposure?: Exposure | null
  exposureCompanies?: number | null
}

/** 회차 빠른 구성 선택지 (GET /api/console/session-compose/options) */
export type ComposeOptions = {
  jobs: { key: string; label: string }[]
  totals: number[]
  focuses: { key: string; label: string; description: string; competencies: string[] }[]
  slots: Record<string, Record<string, { format: ComposeFormat; minutes: number }[]>>
}
export type ComposeRequest = { job: string; totalMinutes: number; focus: string; seed?: number }
export type ComposeNextRequest = ComposeRequest & { index: number; excludeTaskIds: string[] }
export type { ComposeTask, ComposeSlotResponse }
/** definition 은 백엔드 TaskDef (응시 화면 Task 와 같은 필드 + 채점 설정) */
export type ConsoleTaskDetail = {
  summary: ConsoleTaskSummary
  definition: Task & { d4Minutes: number[] | null; requiredHeadings: string[] | null }
}

/** 검수용 PDF 자료 한 개 (pAIr-docs/API/응시_자료_PDF_API.md) */
export type TaskMaterial = { path: string; mimeType: string; sizeBytes: number; pages: number }
export type MaterialPage = { page: number; text: string }

/**
 * 관리자 검수용 과제 파일(GET /api/console/tasks/{taskId}/files, 관리자만).
 * visibility: VISIBLE 응시자에게 보임, HIDDEN 숨은 테스트·정답 등
 */
export type AdminTaskFile = { path: string; visibility: 'VISIBLE' | 'HIDDEN'; readOnly?: boolean; content: string | null }
/** 관리자 검수용 문항(GET /api/console/tasks/{taskId}/questions, 관리자만). 정답과 근거 쪽까지 들어 있다. */
export type AdminQuestion = {
  id: number
  seq: number
  type: 'SINGLE' | 'MULTI' | 'SHORT'
  content: string
  points: number
  choices: { id: number; seq: number; content: string; correct: boolean }[]
  answers: string[]
  sources: { path: string; pages: string }[]
}

/** 파일 올리기(multipart). call() 은 JSON 만 보내서 따로 둔다 */
async function upload<T>(url: string, form: FormData): Promise<T> {
  let res: Response
  try {
    res = await authenticatedFetch(url, { method: 'POST', headers: getAuthHeaders(), body: form })
  } catch (error) {
    if (error instanceof AuthRequestError) throw error
    throw new ApiError('백엔드에 연결할 수 없습니다. backend 서버(포트 8180)가 켜져 있는지 확인하세요.')
  }
  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  if (!res.ok) throw new ApiError(data?.message ?? `요청 실패 (${res.status})`)
  return data as T
}

/** 로그인 헤더가 필요한 파일(CSV, 사진)을 Blob 으로 받는다. 화면에 보일 때는 useBlobUrl 이 브라우저 URL 로 바꾸고 풀어 준다 */
async function fetchBlob(url: string): Promise<Blob> {
  const res = await authenticatedFetch(url, { headers: getAuthHeaders() })
  if (!res.ok) {
    const err = new ApiError(`파일을 받지 못했습니다 (${res.status})`)
    err.status = res.status
    throw err
  }
  return res.blob()
}
const blobUrl = async (url: string) => URL.createObjectURL(await fetchBlob(url))

/** 이벤트 앞뒤 증거 구간의 사진 한 장 (GET .../events/{id}/clip) */
export type ClipFrameView = { id: number; source: 'PC_CAM' | 'PHONE_CAM'; offsetMs: number; sizeBytes: number; deleted: boolean }
/** READY 승격 끝 · PENDING 뒤 4초와 마지막 묶음이 아직 저장 전(availableAt 에 열 수 있는 시각) · EXPIRED 보관 기간이 지남 · NONE 사진을 만들 수 없음. 옛 서버는 status 가 없다 */
export type ClipStatus = 'READY' | 'PENDING' | 'EXPIRED' | 'NONE'
export type EventClipView = {
  eventId: number
  frames: ClipFrameView[]
  status?: ClipStatus
  availableAt?: string | null
  /** 추론 서버가 검출한 물체 박스(0~1 비율). 백엔드가 내려주기 전에는 없고, 그땐 이벤트 detail.boxes 를 쓴다 */
  boxes?: DetectionBox[]
  /** 웹캠 이벤트의 얼굴 박스·귀·고개 각도(0~1 비율). 같은 recvMs 에 여러 얼굴이 올 수 있다. 없으면 이벤트 detail.faces 를 쓴다 */
  faces?: FaceDet[]
  /** 웹캠 TORSO 이벤트의 어깨 중심·너비(0~1 비율). 없으면 이벤트 detail.shoulders 를 쓴다 */
  shoulders?: ShoulderDet[]
  /** 박스 recvMs 와 같은 시계의 이벤트 시작 시각(ms). 없으면 이벤트의 startedAt 을 쓴다 */
  startedAtMs?: number
}
/** 감독 중단 구간 사진 목록 (GET .../participants/{pid}/stream). 각 항목은 그 초의 사진 1장 */
export type StreamChannel = 'webcam' | 'phone'
export type StreamFramesView = {
  eventId: number
  channel: StreamChannel
  from: string
  to: string
  frames: { t: string; n: number }[]
  next: string | null
}
/** 사진 보관 기간·연장 (GET .../retention). 회차 단위 */
export type RetentionView = {
  expiresAt: string
  extensionsUsed: number
  maxExtensions: number
  extensionDays: number
  canExtend: boolean
  /** 기본 보관 일수(서버 추론 3, 아니면 7)와 삭제 예정 며칠 전부터 연장할 수 있는지(서버 추론 1, 아니면 2). 옛 서버는 없어서 7일·2일 전으로 본다 */
  baseDays?: number
  extendableFromDaysBefore?: number
  history: { seq: number; extendedBy: number; extendedAt: string; days: number; expiresBefore: string; expiresAfter: string }[]
}

/** 회차 AI 비용 (GET .../ai-cost, 관리자 전용). 금액은 설정 단가로 계산한 추정치(USD), 캐시 할인 미반영(상한) */
export type AiCostModelLine = {
  model: string
  calls: number
  inputTokens: number
  outputTokens: number
  cachedTokens: number
  usd: number | null
}
export type AiCostPart = {
  calls: number
  inputTokens: number
  outputTokens: number
  cachedTokens: number
  usd: number
  models: AiCostModelLine[]
}
export type SessionAiCost = {
  sessionId: number
  attempts: number
  totalUsd: number
  perAttemptUsd: number | null
  chat: AiCostPart
  scoring: AiCostPart
  unpricedModels: string[]
}

/** 관리자 통계 (GET /api/admin/stats). 기간은 한국 시간 날짜(YYYY-MM-DD), to 포함. members 의 users·companyMembers·companies 는 지금 값 */
export type StatsBand = { range: string; count: number }
/** 과제 하나의 채점 수와 평균 점수 (taskId 는 과제 코드) */
export type StatsTaskScore = { taskId: string; title: string; scored: number; averageScore: number | null }
export type AdminStats = {
  from: string
  to: string
  members: { users: number; companyMembers: number; companies: number; newUsers: number; withdrawn: number }
  selfDiagnosis: {
    started: number
    submitted: number
    scored: number
    averageScore: number | null
    bands: StatsBand[]
    tasks: StatsTaskScore[]
  }
  live: {
    sessions: number
    participants: number
    started: number
    submitted: number
    scored: number
    averageScore: number | null
    bands: StatsBand[]
  }
  ai: {
    totalUsd: number
    selfChat: AiCostPart
    liveChat: AiCostPart
    scoring: AiCostPart
    taskGen: { jobs: number; calls: number; inputTokens: number; outputTokens: number; cachedTokens: number; usd: number }
    unpricedModels: string[]
  }
  credits: { paidCount: number; paidKrw: number; refundedCount: number; refundedKrw: number }
}

/** 관리자 회원 목록 (GET /api/admin/members). 자가진단 수치는 전체 기간, creditBalance 는 일반 회원만 */
export type AdminMemberRole = 'ALL' | 'USER' | 'COMPANY' | 'ADMIN'
export type AdminMember = {
  id: number
  name: string
  email: string
  role: 'USER' | 'MANAGER' | 'PROCTOR' | 'ADMIN'
  status: 'ACTIVE' | 'PENDING'
  companyName: string | null
  joinedAt: string
  selfAttempts: number
  selfSubmitted: number
  averageScore: number | null
  creditBalance: number | null
  lastAttemptAt: string | null
}
export type AdminMemberPage = { members: AdminMember[]; page: number; size: number; totalElements: number; totalPages: number }

const S = '/api/console/sessions'
const COMPOSE = '/api/console/session-compose'

export const consoleApi = {
  composeOptions: () => call<ComposeOptions>('GET', `${COMPOSE}/options`),
  composeSuggest: (req: ComposeRequest) => call<{ slots: ComposeSlotResponse[] }>('POST', `${COMPOSE}/suggest`, req),
  composeNext: (req: ComposeNextRequest) => call<{ task: ComposeTask | null; candidates: number }>('POST', `${COMPOSE}/next`, req),
  sessions: (companyId?: number) => call<SessionSummary[]>('GET', companyId == null ? S : `${S}?companyId=${companyId}`),
  session: (id: number) => call<SessionDetail>('GET', `${S}/${id}`),
  createSession: (req: SessionRequest) => call<SessionSummary>('POST', S, req),
  updateSession: (id: number, req: SessionRequest) => call<SessionSummary>('PUT', `${S}/${id}`, req),
  cancelSession: (id: number) => call<SessionSummary>('POST', `${S}/${id}/cancel`),

  addParticipants: (id: number, participants: ParticipantInput[]) =>
    call<AddParticipantsResult>('POST', `${S}/${id}/participants`, { participants }),
  importCsv: (id: number, file: File, dryRun = false) => {
    const form = new FormData()
    form.append('file', file)
    return upload<AddParticipantsResult>(`${S}/${id}/participants/csv?dryRun=${dryRun}`, form)
  },
  templateCsvUrl: `${S}/participants-template.csv`,
  removeParticipant: (id: number, participantId: number) => call<void>('DELETE', `${S}/${id}/participants/${participantId}`),
  resendInvite: (id: number, participantId: number) => call<void>('POST', `${S}/${id}/participants/${participantId}/invite`),
  /** 만료된 입장 링크를 되살린다 (매니저·감독관·관리자). 시험 시간은 연장하지 않는다 */
  restoreLink: (id: number, participantId: number) =>
    call<ParticipantView>('POST', `${S}/${id}/participants/${participantId}/restore-link`),

  /** 진행 중인 회차에서 만료됐고 아직 제출하지 않은 응시자의 링크를 모두 되살린다. 한 명 복구와 권한·기록이 같다 */
  restoreExpiredLinks: (id: number) => call<{ restored: number }>('POST', `${S}/${id}/restore-links`),

  events: (id: number) => call<ProctorEventView[]>('GET', `${S}/${id}/events`),
  participantEvents: (id: number, participantId: number) =>
    call<ProctorEventView[]>('GET', `${S}/${id}/participants/${participantId}/events`),
  review: (id: number, eventId: number, review: EventReview | null, note?: string) =>
    call<ProctorEventView>('PUT', `${S}/${id}/events/${eventId}/review`, { review, note }),
  /** 구간 판정: 가까이 이어진 이벤트들에 같은 판정을 한 번에. 브라우저 이벤트는 서버가 건너뛰고, 바뀐 카메라 이벤트만 돌려준다 */
  reviewAll: (id: number, eventIds: number[], review: EventReview | null, note?: string) =>
    call<ProctorEventView[]>('PUT', `${S}/${id}/events/review`, { eventIds, review, note }),
  snapshotBlob: (id: number, eventId: number) => fetchBlob(`${S}/${id}/events/${eventId}/snapshot`),
  /** 이벤트 앞뒤 증거 구간 목록 (시간순) */
  eventClip: (id: number, eventId: number) => call<EventClipView>('GET', `${S}/${id}/events/${eventId}/clip`),
  clipImageBlob: (id: number, eventId: number, frameId: number) => fetchBlob(`${S}/${id}/events/${eventId}/clip/${frameId}/image`),
  /** 감독 중단 구간 사진 목록 (감독 중단 이벤트의 시작~끝 안에서만 열린다. 밖이면 403 OUT_OF_ALLOWED_RANGE) */
  streamFrames: (id: number, participantId: number, eventId: number, channel: StreamChannel, from?: string, limit = 120) =>
    call<StreamFramesView>(
      'GET',
      `${S}/${id}/participants/${participantId}/stream?eventId=${eventId}&channel=${channel}&limit=${limit}${from ? `&from=${enc(from)}` : ''}`,
    ),
  streamFrameUrl: (id: number, participantId: number, eventId: number, channel: StreamChannel, t: string) =>
    blobUrl(`${S}/${id}/participants/${participantId}/stream/frame?eventId=${eventId}&channel=${channel}&t=${enc(t)}`),
  /** { 이벤트번호: 사진 장수 } — 증거 구간이 있는 이벤트 표시용 */
  clips: (id: number) => call<Record<string, number>>('GET', `${S}/${id}/clips`),
  retention: (id: number) => call<RetentionView>('GET', `${S}/${id}/retention`),
  extendRetention: (id: number) => call<RetentionView>('POST', `${S}/${id}/retention/extend`),
  /** 점검 결과: 진행 중이면 LIVE(실시간), 저장됐으면 SAVED. 아직 없으면 null */
  envCheck: (id: number, participantId: number) => call<EnvCheckView | null>('GET', `${S}/${id}/participants/${participantId}/env-check`),
  /** 점검 사진(귀 왼쪽·오른쪽, 손목) 목록. 이어폰·스마트워치는 감독관이 이 사진으로 확인한다 */
  envCheckPhotos: (id: number, participantId: number) =>
    call<EnvCheckPhotoView[]>('GET', `${S}/${id}/participants/${participantId}/env-check/photos`),
  envCheckPhotoBlob: (id: number, photoId: number) => fetchBlob(`${S}/${id}/env-check/photos/${photoId}/image`),
  /** 점검에 실패한 항목이 있는 채 입장한 응시자 모음 */
  envCheckFailures: (id: number) => call<EnvCheckFailureView[]>('GET', `${S}/${id}/env-check-failures`),
  sendNotice: (id: number, participantId: number, message: string) =>
    call<NoticeView>('POST', `${S}/${id}/participants/${participantId}/notices`, { message }),
  notices: (id: number, participantId: number) => call<NoticeView[]>('GET', `${S}/${id}/participants/${participantId}/notices`),

  results: (id: number) => call<SessionResult>('GET', `${S}/${id}/results`),
  aiCost: (id: number) => call<SessionAiCost>('GET', `${S}/${id}/ai-cost`),
  /** 관리자 회원 목록 (관리자 전용). page 는 0부터 */
  adminMembers: (role: AdminMemberRole, q: string, page: number, size = 20) =>
    call<AdminMemberPage>('GET', `/api/admin/members?role=${role}&q=${encodeURIComponent(q)}&page=${page}&size=${size}`),
  /** 관리자 통계 (관리자 전용) */
  adminStats: (from: string, to: string) =>
    call<AdminStats>('GET', `/api/admin/stats?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
  /** 종료된 회차에서 채점으로 넘어가지 못한 응시를 다시 넘긴다 (pending: 멈춘 응시 수, failed: 이번에도 못 넘긴 수) */
  rescueSession: (id: number) => call<{ pending: number; failed: number }>('POST', `${S}/${id}/rescue`),
  resultsCsvUrl: (id: number) => blobUrl(`${S}/${id}/results.csv`),
  resultsXlsxUrl: (id: number) => blobUrl(`${S}/${id}/results.xlsx`),
  templateXlsxUrl: () => blobUrl(`${S}/participants-template.xlsx`),

  tasks: () => call<ConsoleTaskSummary[]>('GET', '/api/console/tasks'),
  task: (taskId: string) => call<ConsoleTaskDetail>('GET', `/api/console/tasks/${enc(taskId)}`),
  /** 같은 묶음의 언어판(기준 과제 먼저). 검수 대기 과제도 준다. 기준 과제 code 로도 언어판 code 로도 같은 묶음 */
  taskVariants: (taskId: string) => call<TaskVariant[]>('GET', `/api/console/tasks/${enc(taskId)}/variants`),
  publishTask: (taskId: string) => call<ConsoleTaskSummary>('POST', `/api/console/tasks/${enc(taskId)}/publish`),
  hideTask: (taskId: string) => call<ConsoleTaskSummary>('POST', `/api/console/tasks/${enc(taskId)}/hide`),
  /** 과제 삭제 (관리자). 204. 404 = 없는 과제, 409 = 지울 수 없음(공개 중·응시 기록·회차 포함·복사본). 메시지는 그대로 보여 준다 */
  deleteTask: (taskId: string) => call<null>('DELETE', `/api/console/tasks/${enc(taskId)}`),
  /** 용도 바꾸기 (검수 전 과제만. 409 = 공개한 적 있는 과제 또는 복사본) */
  changeUsage: (taskId: string, usage: TaskUsage) =>
    call<ConsoleTaskSummary>('PATCH', `/api/console/tasks/${enc(taskId)}/usage`, { usage }),

  materials: (taskId: string) => call<TaskMaterial[]>('GET', `/api/console/tasks/${enc(taskId)}/materials`),
  /** PDF 는 인증 헤더가 필요해 fetch → blob URL 로 받는다. 다 쓰면 URL.revokeObjectURL */
  materialFileBlob: (taskId: string, path: string) => fetchBlob(`/api/console/tasks/${enc(taskId)}/materials/file?path=${enc(path)}`),
  materialPages: (taskId: string, path: string, pages?: string) =>
    call<MaterialPage[]>(
      'GET',
      `/api/console/tasks/${enc(taskId)}/materials/pages?path=${enc(path)}${pages ? `&pages=${enc(pages)}` : ''}`,
    ),
  taskFiles: (taskId: string) => call<AdminTaskFile[]>('GET', `/api/console/tasks/${enc(taskId)}/files`),
  taskQuestions: (taskId: string) => call<AdminQuestion[]>('GET', `/api/console/tasks/${enc(taskId)}/questions`),
}
