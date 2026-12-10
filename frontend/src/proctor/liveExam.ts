// 실전 시험 맥락. 입장 화면에서 시험을 시작하면 저장하고, 응시 화면은 이것이 있을 때만 "실전"으로 본다.
// 자가진단은 이 맥락이 없으므로 부정행위 감독(브라우저 이벤트·카메라)을 전혀 켜지 않는다.
// 탭을 닫으면 사라지도록 sessionStorage 에 둔다 (초대 토큰이 오래 남지 않게).

export type LiveExam = {
  invite: string
  title: string
  startsAt: string
  endsAt: string
  proctoring: boolean
  /** 과제 ID → 응시 ID */
  attempts: Record<string, string>
  /** 감독 기준값 묶음. 개발(코딩) 과제 회차면 'coding' (서버가 아직 내려주지 않으면 비어 있고 기본값을 쓴다) */
  proctorProfile?: 'default' | 'coding'
  /** 서버 추론 감독 회차 (프론트 스위치와 회차 플래그가 모두 켜졌을 때만 true) */
  serverVision?: boolean
  /** 서버 시각 - 내 시각 (ms) */
  serverOffsetMs: number
}

const KEY = 'pair:live-exam'
/** 응시 ID → 초대 토큰. 시험이 끝나 실전 맥락을 지운 뒤에도 제출 완료 화면이 응시를 조회하므로 따로 둔다(탭을 닫으면 사라진다) */
const INVITES_KEY = 'pair:live-invites'
// sessionStorage 를 못 쓰는 브라우저에서도 이번 화면 동안은 요청을 보낼 수 있게 메모리에도 둔다
const memoryInvites: Record<string, string> = {}

function storage(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null
  }
}

function readInvites(): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(storage()?.getItem(INVITES_KEY) ?? '{}')
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {}
  } catch {
    return {}
  }
}

/** 이 응시의 초대 토큰. 실전 응시 API 는 이 토큰으로 응시자를 확인한다. 자가진단이면 null */
export function inviteForAttempt(attemptId: string): string | null {
  const saved = readInvites()[attemptId] ?? memoryInvites[attemptId] ?? readLiveExam(attemptId)?.invite
  return typeof saved === 'string' ? saved : null
}

export function saveLiveExam(live: LiveExam) {
  const invites = Object.fromEntries(Object.values(live.attempts).map((id) => [id, live.invite]))
  Object.assign(memoryInvites, invites)
  try {
    storage()?.setItem(INVITES_KEY, JSON.stringify({ ...readInvites(), ...invites }))
  } catch {
    /* 메모리 값으로 동작한다 */
  }
  try {
    storage()?.setItem(KEY, JSON.stringify(live)) // NOSONAR: 서버가 준 값을 같은 출처 저장소에만 둔다
  } catch {
    /* 저장 못 하면 이번 화면에서만 실전으로 동작 */
  }
}

export function clearLiveExam() {
  try {
    storage()?.removeItem(KEY)
  } catch {
    /* 무시 */
  }
}

/** 이 탭에서 진행 중인 실전 시험의 입장 토큰. 탭을 닫으면 사라진다 (같은 링크로 이어서 들어올 수 있는지 판단에 쓴다) */
export function readLiveInvite(): string | null {
  try {
    const raw = storage()?.getItem(KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isLiveExam(parsed) ? parsed.invite : null
  } catch {
    return null
  }
}

function isLiveExam(v: unknown): v is LiveExam {
  if (!v || typeof v !== 'object') return false
  const o = v as Record<string, unknown>
  return typeof o.invite === 'string' && typeof o.endsAt === 'string' && typeof o.attempts === 'object' && o.attempts !== null
}

/** attemptId 가 이 실전 시험의 응시일 때만 돌려준다 */
export function readLiveExam(attemptId: string): LiveExam | null {
  try {
    const raw = storage()?.getItem(KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isLiveExam(parsed)) return null
    return Object.values(parsed.attempts).includes(attemptId) ? parsed : null
  } catch {
    return null
  }
}

/** 서버 기준 남은 초 */
export function secondsLeft(live: LiveExam, now = Date.now()): number {
  return Math.floor((Date.parse(live.endsAt) - (now + live.serverOffsetMs)) / 1000)
}
