// 응시 화면의 업무 티켓(개발)과 산출물 형태(비개발) 화면 모델. 서버가 칸을 안 주면 null 이라 옛 화면 그대로 보인다.

export type Ticket = {
  key: string
  title: string
  status: string
  priority: string
  requester: string
  assignee: string
  due: string
  background: string[]
  acceptance: string[]
  links: string[]
}

export type DeliverableKind = 'MAIL_REPLY' | 'DECISION_MEMO' | 'ONE_PAGE_REPORT' | 'CALC_SHEET' | 'PLAN'
export type MailHead = { to: string; cc: string; subject: string }
export type Deliverable = { kind: DeliverableKind; file: string; mail: MailHead | null }

const KINDS: readonly DeliverableKind[] = ['MAIL_REPLY', 'DECISION_MEMO', 'ONE_PAGE_REPORT', 'CALC_SHEET', 'PLAN']

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : [])
const rec = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null

/** 과제 응답에서 칸을 찾는다. 최상위에 있거나 settings 안에 있어도 읽는다 */
const field = (task: unknown, name: string): Record<string, unknown> | null => {
  const t = rec(task)
  if (!t) return null
  return rec(t[name]) ?? rec(rec(t.settings)?.[name])
}

/** 티켓 칸을 읽는다. 없거나 제목과 번호가 모두 비면 null(옛 과제 화면) */
export function ticketOf(task: unknown): Ticket | null {
  const raw = field(task, 'ticket')
  if (!raw) return null
  const t: Ticket = {
    key: str(raw.key),
    title: str(raw.title),
    status: str(raw.status),
    priority: str(raw.priority),
    requester: str(raw.requester),
    assignee: str(raw.assignee),
    due: str(raw.due),
    background: strList(raw.background),
    acceptance: strList(raw.acceptance),
    links: strList(raw.links),
  }
  return t.key || t.title ? t : null
}

/** 산출물 칸을 읽는다. 모르는 형태는 기획안으로 본다. 없으면 null(옛 화면) */
export function deliverableOf(task: unknown): Deliverable | null {
  const raw = field(task, 'deliverable')
  if (!raw) return null
  const kind = KINDS.find((k) => k === raw.kind) ?? 'PLAN'
  const m = rec(raw.mail)
  const mail = kind === 'MAIL_REPLY' && m ? { to: str(m.to), cc: str(m.cc), subject: str(m.subject) } : null
  return { kind, file: str(raw.file), mail }
}

const HEADS: Record<DeliverableKind, { label: string; hint: string }> = {
  MAIL_REPLY: { label: '회신 메일', hint: '받은 요청에 답하는 메일을 써 주세요' },
  DECISION_MEMO: { label: '의사결정 메모', hint: '선택지를 비교하고 결정과 이유를 적어 주세요' },
  ONE_PAGE_REPORT: { label: '1장 보고서', hint: '한 장 안에 핵심만 정리해 주세요' },
  CALC_SHEET: { label: '계산표', hint: '값을 계산하고 근거를 표로 남겨 주세요' },
  PLAN: { label: '기획안', hint: '계획을 항목별로 정리해 주세요' },
}

/** 산출물 이름(리포트, 미리보기 표시용). 칸이 없으면 null */
export const deliverableLabel = (d: Deliverable | null): string | null => (d ? HEADS[d.kind].label : null)

const MAIL_HEAD_LINE = /^\s*(받는\s*사람|참조|제목)\s*[:：]/

/**
 * 회신 메일 산출물 파일(받는 사람, 참조, 제목 줄 + "## 본문" + 쓴 글)에서 쓴 본문만 뺀다.
 * "## 본문" 줄이 있으면 그 아래 전부, 없으면 머리 줄만 걷어 낸 나머지를 본문으로 본다.
 */
export function mailBodyOf(content: string): string {
  const lines = content.split(/\r?\n/)
  const at = lines.findIndex((l) => /^#{1,6}\s*본문\s*$/.test(l.trim()))
  if (at >= 0)
    return lines
      .slice(at + 1)
      .join('\n')
      .trim()
  return lines
    .filter((l) => !MAIL_HEAD_LINE.test(l))
    .join('\n')
    .trim()
}

/** 과제 응답에서 산출물 형태와 티켓을 한 번에 읽는다. 둘 다 없으면 null(칸을 숨긴다) */
export function taskFormatOf(task: unknown): { deliverable: Deliverable | null; ticket: Ticket | null } | null {
  const deliverable = deliverableOf(task)
  const ticket = ticketOf(task)
  return deliverable || ticket ? { deliverable, ticket } : null
}

/**
 * 띠와 요약 한 줄 글: 비개발은 "산출물 형태: 회신 메일", 개발은 "PAIR-213 제목". 둘 다 없으면 null(칸을 숨긴다)
 */
export function taskFormatText(task: unknown): string | null {
  const d = deliverableLabel(deliverableOf(task))
  const t = ticketOf(task)
  if (t) return [t.key, t.title].filter(Boolean).join(' ')
  return d ? `산출물 형태: ${d}` : null
}

/** 편집기 위 머리 문구. 칸이 없으면 null */
export function deliverableHead(d: Deliverable | null): { label: string; hint: string } | null {
  return d ? HEADS[d.kind] : null
}

/** 메일 머리 세 줄(받는 사람, 참조, 제목). 참조가 비면 '없음' */
export function mailRows(mail: MailHead): { name: string; label: string; value: string }[] {
  return [
    { name: 'to', label: '받는 사람', value: mail.to },
    { name: 'cc', label: '참조', value: mail.cc || '없음' },
    { name: 'subject', label: '제목', value: mail.subject },
  ]
}

export type StatusTone = 'brand' | 'caution' | 'signal' | 'muted'
/** 상태 글자로 배지 색을 고른다 */
export function statusTone(status: string): StatusTone {
  if (/완료|종료|Done|Closed/i.test(status)) return 'signal'
  if (/검토|리뷰|Review/i.test(status)) return 'caution'
  if (/진행|Progress|Open|할 일|To ?Do/i.test(status)) return 'brand'
  return 'muted'
}

/** 중요도 글자로 높음 여부를 본다 */
export const isHighPriority = (priority: string): boolean => /긴급|높음|상|High|Urgent|Critical/i.test(priority)

/** 티켓 머리 한 줄에 보일 항목. 빈 값은 뺀다 */
export function ticketMeta(t: Ticket): { label: string; value: string }[] {
  return [
    { label: '요청자', value: t.requester },
    { label: '담당', value: t.assignee },
    { label: '기한', value: t.due },
  ].filter((m) => m.value)
}

/** 완료 조건 체크 상태(응시 중 로컬 저장용). 저장 글자는 체크한 항목 번호 배열 */
export function parseChecks(raw: string | null, count: number): boolean[] {
  const out = Array.from({ length: count }, () => false)
  try {
    const v: unknown = raw ? JSON.parse(raw) : []
    if (Array.isArray(v)) for (const i of v) if (Number.isInteger(i) && i >= 0 && i < count) out[i as number] = true
  } catch {
    // 깨진 저장값은 모두 해제로 본다
  }
  return out
}
export const serializeChecks = (checks: readonly boolean[]): string => JSON.stringify(checks.flatMap((c, i) => (c ? [i] : [])))
export const toggleCheck = (checks: readonly boolean[], i: number): boolean[] => checks.map((c, j) => (j === i ? !c : c))
export const checksKey = (sessionId: string, ticketKey: string): string => `pair.ticketChecks.${sessionId}.${ticketKey}`

/** 연결된 자료 경로가 파일 목록에 있는지 */
export const linkOpenable = (path: string, files: readonly string[]): boolean => files.includes(path)
