export const queryKeys = {
  tasks: ['tasks'] as const,
  attempts: (includeEmpty: boolean) => ['attempts', includeEmpty ? 'with-empty' : 'submitted'] as const,
  report: (attemptId: string) => ['report', attemptId] as const,
  /** 실전 응시자에게 회차가 켠 결과 요약(역량별 강점 한 줄) */
  candidateSummary: (attemptId: string) => ['candidate-summary', attemptId] as const,
  /** 실전 회차 입장 정보(과제별 제출 상태). 초대 토큰별 */
  liveEntry: (invite: string) => ['live-entry', invite] as const,
  /** 입장 화면(Entry)의 입장 정보 + 서버 시각 보정값. 서버 추론 준비를 기다리는 동안 다시 읽는다 */
  liveEntryGate: (invite: string) => ['live-entry-gate', invite] as const,
  attempt: (attemptId: string) => ['attempt', attemptId] as const,
  /** 후속 질문 화면이 읽는 응시별 질문(생성 중이면 다시 읽는다) */
  followUpQuestions: (attemptId: string) => ['follow-up-questions', attemptId] as const,
  /** 리포트에 보여 줄, 응시자가 낸 산출물 파일 */
  attemptFile: (attemptId: string, path: string) => ['attempt-file', attemptId, path] as const,
  creditsHistory: (userId: number, purchasePage: number, ledgerPage: number) =>
    ['credits-history', userId, purchasePage, ledgerPage] as const,
  reviewTrees: (taskId: string, count: number) => ['review-trees', taskId, count] as const,
  reviewCheckpoints: (laneKey: string) => ['review-checkpoints', laneKey] as const,
  compare: (aId: string, bId: string) => ['review-compare', aId, bId] as const,
  profile: (userId: number) => ['profile', userId] as const,
  invitation: (token: string) => ['invitation', token] as const,
  /** 회차 빠른 구성 선택지 */
  sessionComposeOptions: ['session-compose-options'] as const,
  consoleTask: (id: string) => ['console-task', id] as const,
  consoleTaskVariants: (id: string) => ['console-task-variants', id] as const,
  taskReview: (kind: string, code: string) => ['task-review', kind, code] as const,
  taskGenCost: (track: string, minutes: number, mode: string, count: number) => ['task-gen-cost', track, minutes, mode, count] as const,
  taskGenConfig: ['task-gen-config'] as const,
  genJobDetail: (jobId: string) => ['gen-job-detail', jobId] as const,
  genJobs: ['gen-jobs', 'active'] as const,
  genJobsRefreshing: ['gen-jobs', 'refreshing'] as const,
  /** 회사 목록. useLoad 도 이 키를 그대로 쓴다 */
  adminCompanies: ['admin-companies'] as const,
  /** 관리자 회원 목록 (역할·검색어·페이지별) */
  adminMembers: (role: string, q: string, page: number) => ['admin-members', role, q, page] as const,
  /** 응시 하나의 MMR 변화 (리포트 카드) */
  attemptRating: (attemptId: string) => ['attempt-rating', attemptId] as const,
  /** 응시 하나에서 본 별점 상태 (리포트 카드) */
  attemptStars: (attemptId: string) => ['attempt-stars', attemptId] as const,
  /** 과제 별점 팝업(점수 구간별 평균). 별점을 주면 prefix 로 모두 다시 읽는다 */
  taskStarsAll: ['task-stars'] as const,
  taskStars: (taskId: string) => ['task-stars', taskId] as const,
  /** 추론 서버 상태 (관리자 콘솔) */
  visionServer: ['vision-server'] as const,
  /** 추론 서버 켜기 요청 목록 (관리자) */
  visionServerRequests: ['vision-server', 'requests'] as const,
  /** 콘솔 상단바 알림 종의 본인 알림 목록 */
  notifications: ['notifications'] as const,
  /** 서버의 웹 푸시 사용 여부와 공개 키 */
  pushConfig: ['push-config'] as const,
  /** 이 브라우저가 웹 푸시에 등록돼 있는지 */
  pushSubscribed: ['push-subscribed'] as const,
  /** 회차 하나의 추론 서버 준비 대기 상태 (매니저 화면) */
  visionRequestState: (sessionId: number) => ['vision-request-state', sessionId] as const,
  /** 감독 중단 구간 사진 목록의 첫 쪽 (채널별) */
  streamFrames: (sessionId: number, participantId: number, eventId: number, channel: string) =>
    ['stream-frames', sessionId, participantId, eventId, channel] as const,
  /** 과제별 최고점 랭킹 (과제·페이지별) */
  taskRanking: (taskId: string, season: number | null, page: number) => ['task-ranking', taskId, season, page] as const,
  /** 끝난 시즌 목록과 그 시즌 최종 순위 */
  rankingSeasons: ['ranking-seasons'] as const,
  seasonRanking: (season: number, page: number) => ['season-ranking', season, page] as const,
  /** 과제 목록 한 줄씩(정의 없이, 랭킹의 과제 고르기) */
  taskList: ['task-list'] as const,
  /** 추천 카드의 과제 언어 정보용 과제 목록 */
  taskLanguages: ['task-languages'] as const,
  /** MMR 에 맞는 추천 과제(대시보드·과제 화면) */
  recommendations: ['task-recommendations'] as const,
  /** MMR 랭킹 (페이지별) */
  rankings: (page: number) => ['rankings', page] as const,
  /** 닉네임을 쓸 수 있는지 (입력이 멈춘 뒤의 값별) */
  nicknameAvailability: (nickname: string) => ['nickname-availability', nickname] as const,
  /** 관리자 통계 (기간별) */
  adminMonitoring: (range: string) => ['admin-monitoring', range] as const,
  adminStats: (from: string, to: string) => ['admin-stats', from, to] as const,
  /** 문제 건의함 전체(상태를 바꾼 뒤 모든 조건의 목록을 다시 받을 때) */
  /** 화면 위 장애·점검 공지(로그인 없이) */
  announcements: ['announcements'] as const,
  /** 관리자 공지 목록(내린 것 포함) */
  adminAnnouncements: ['admin-announcements'] as const,
  taskIssuesAll: ['admin-task-issues'] as const,
  taskIssues: (taskId: string, category: string, status: string, page: number) =>
    ['admin-task-issues', taskId, category, status, page] as const,
  /** 문제 건의함 요약 카드의 상태별 건수(taskIssuesAll 아래라 상태를 바꾸면 함께 다시 받는다) */
  taskIssueCount: (status: string) => ['admin-task-issues', 'count', status] as const,
  blob: (...parts: (string | number)[]) => ['blob', ...parts] as const,

  // 콘솔 화면(useLoad). 키 모양이 다르면 같은 이름이어도 캐시가 섞이지 않는다
  /** 과제 목록을 변형끼리 묶은 모양(회차 만들기). 원본 목록은 consoleTasksQuery 가 따로 쓴다 */
  consoleTasksGrouped: ['console-tasks-grouped'] as const,
  consoleSessions: ['console-sessions'] as const,
  consoleSessionDetail: (id: number) => ['console-session-detail', id] as const,
  /** 회차 이벤트: 실시간 탭({list, at})과 결과 탭(목록)은 모양이 달라 키를 나눈다 */
  consoleLiveEvents: (id: number) => ['console-live-events', id] as const,
  consoleEvents: (id: number) => ['console-events', id] as const,
  consoleResults: (id: number) => ['console-results', id] as const,
  consoleEnvFailures: (id: number) => ['console-env-failures', id] as const,
  consoleEnvCheck: (sessionId: number, participantId: number) => ['console-env-check', sessionId, participantId] as const,
  consoleNotices: (sessionId: number, participantId: number) => ['console-notices', sessionId, participantId] as const,
  consoleEnvPhotos: (sessionId: number, participantId: number) => ['console-env-photos', sessionId, participantId] as const,
  consoleParticipantEvents: (sessionId: number, participantId: number) => ['console-participant-events', sessionId, participantId] as const,
  consoleClips: (sessionId: number) => ['console-clips', sessionId] as const,
  consoleEventClip: (sessionId: number, eventId: number) => ['console-event-clip', sessionId, eventId] as const,
  consoleRetention: (sessionId: number) => ['console-retention', sessionId] as const,
  consoleAiCost: (sessionId: number) => ['console-ai-cost', sessionId] as const,
  consoleAttemptSession: (sessionId: number) => ['console-attempt-session', sessionId] as const,
  consoleAttemptReport: (attemptId: string) => ['console-attempt-report', attemptId] as const,
  companyInquiries: ['company-inquiries'] as const,
  companyMembers: ['company-members'] as const,
  adminCompany: (id: number) => ['admin-company', id] as const,
  companySessions: (id: number) => ['company-sessions', id] as const,
}

/**
 * 사용자 화면 데이터 기본 옵션: 화면을 열 때마다 새로 받고(staleTime 0), 화면을 떠나면 캐시를 버린다(gcTime 0).
 * 옮기기 전(useEffect 로 직접 부르던 때)과 같게 보이고, 로그아웃 뒤 다른 계정에 이전 데이터가 남지 않는다.
 */
export const freshOnMount = { staleTime: 0, gcTime: 0 } as const

export const errorMessage = (e: unknown): string | null => (e == null ? null : e instanceof Error ? e.message : String(e))
