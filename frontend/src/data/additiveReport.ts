// 가산식 리포트 모델: 체크 결과를 "받은 점수" 중심의 화면 모델로 바꾸는 순수 함수.
// 가산식에서 CheckResult.deducted 는 가점 체크면 "못 받은 점수", 큰 감점(S)이면 "깎은 점수"다.
import type { CheckResult, Report, ReportItem } from '../api.ts'
import {
  ADDITIVE_ONLY_STATUS,
  ADDITIVE_SCHEME,
  FILE_EVIDENCE,
  FOLLOWUP_EVIDENCE,
  RESULT_CODE,
  TURN_EVIDENCE,
  gOf,
  isPenaltyCode,
  isScaleCode,
  readHiddenNote,
  readScheme,
} from './reportFields.ts'

/** 가산식 리포트인가. scheme 칸이 있으면 그것을 따르고, 없으면 가산식에만 나오는 체크 상태가 있는지로 본다 */
export function isAdditiveReport(r: Pick<Report, 'items'> & { scheme?: string | null }): boolean {
  const scheme = readScheme(r)
  if (scheme) return scheme.toLowerCase() === ADDITIVE_SCHEME
  return (r.items ?? []).some((it) => (it.checks ?? []).some((c) => ADDITIVE_ONLY_STATUS.includes(c.status)))
}

export type GainTone = 'good' | 'part' | 'none' | 'warn' | 'skip'

export const GAIN_STATUS: Record<string, { text: string; tone: GainTone }> = {
  AWARDED: { text: '보임', tone: 'good' },
  NOT_SHOWN: { text: '안 보임', tone: 'none' },
  SPLIT: { text: '판정 엇갈림, 부분 점수', tone: 'part' },
  PARTIAL: { text: '일부만 달성', tone: 'part' },
  NO_EVIDENCE: { text: '근거 없음', tone: 'warn' },
  SKIPPED: { text: '해당 없음', tone: 'skip' },
}

export type GainRow = {
  code: string
  label: string
  status: string
  statusText: string
  tone: GainTone
  got: number
  max: number
  reason: string | null
  evidence: string[]
  judges: CheckResult['judges']
}

export type PenaltyRow = {
  code: string
  label: string
  hit: boolean
  part: boolean
  cut: number
  max: number
  reason: string | null
  evidence: string[]
}

export type ItemView = {
  key: string
  gains: GainRow[]
  penalties: PenaltyRow[]
  /** g(R)로 줄어든 점수. 0 이면 줄지 않음 */
  scaledLoss: number
  /** 이 항목에서 체크로 받은 점수 합(g 적용 전) */
  gotRaw: number
}

const own = (c: CheckResult) => Math.max(0, c.points - c.deducted)

export function itemView(it: ReportItem): ItemView {
  const checks = it.checks ?? []
  const gains: GainRow[] = []
  const penalties: PenaltyRow[] = []
  let scaledLoss = 0
  for (const c of checks) {
    if (isScaleCode(c.code)) {
      scaledLoss += Math.max(0, c.deducted)
    } else if (isPenaltyCode(c.code)) {
      const cut = Math.max(0, c.deducted)
      penalties.push({
        code: c.code,
        label: c.label,
        hit: c.status === 'DEDUCTED' || cut > 0,
        part: c.status === 'SPLIT' && cut > 0,
        cut,
        max: c.points,
        reason: c.reason,
        evidence: c.evidence ?? [],
      })
    } else {
      // 옛 응시 형식(PASSED)이 섞여 와도 깨지지 않게 PASSED 는 안 보임, DEDUCTED 는 못 받음으로 읽는다
      const known = GAIN_STATUS[c.status] ?? GAIN_STATUS.NOT_SHOWN
      gains.push({
        code: c.code,
        label: c.label,
        status: c.status,
        statusText: known.text,
        tone: known.tone,
        got: c.status === 'SKIPPED' ? 0 : own(c),
        max: c.points,
        reason: c.reason,
        evidence: c.evidence ?? [],
        judges: c.judges,
      })
    }
  }
  return { key: it.key, gains, penalties, scaledLoss, gotRaw: gains.reduce((s, g) => s + g.got, 0) }
}

export type ResultView = { got: number; max: number; ratio: number; g: number; line: string }

/** 결과 R 체크로 "결과 R이 과정 점수를 얼마나 묶었는지" 한 줄을 만든다. R 체크가 없으면 null */
export function resultView(items: ReportItem[]): ResultView | null {
  for (const it of items) {
    const c = (it.checks ?? []).find((k) => k.code === RESULT_CODE)
    if (!c || c.points <= 0) continue
    const got = own(c)
    const ratio = Math.max(0, Math.min(1, got / c.points))
    const g = gOf(ratio)
    const pct = Math.round(g * 100)
    const r = Math.round(ratio * 100)
    const line =
      pct >= 100
        ? `결과가 ${r}%라서 과정 점수를 그대로 인정했어요.`
        : `결과가 ${r}%라서 과정 점수의 ${pct}%만 인정했어요. 과정에서 잘 해도 결과가 낮으면 점수가 줄어요.`
    return { got, max: c.points, ratio, g, line }
  }
  return null
}

/** 항목 카드 설명 한 줄 */
export function itemNote(v: ItemView): string {
  const hit = v.penalties.filter((p) => p.hit).length
  const shown = v.gains.filter((g) => g.tone === 'good' || g.tone === 'part').length
  const parts: string[] = []
  if (v.gains.length > 0) parts.push(`보여 준 것 ${shown}/${v.gains.length}개`)
  if (v.scaledLoss > 0) parts.push(`결과 반영으로 -${v.scaledLoss}점`)
  if (hit > 0) parts.push(`큰 감점 ${hit}건`)
  return parts.length > 0 ? parts.join(', ') : '판정한 체크가 없어요'
}

export type EvidenceKind =
  { kind: 'turn'; turn: number } | { kind: 'followup'; q: number } | { kind: 'file'; name: string } | { kind: 'text'; text: string }

/** 근거 문자열을 칩 종류로 나눈다. 모르는 모양은 일반 글자 */
export function evidenceKind(raw: string): EvidenceKind {
  const s = raw.trim()
  const t = TURN_EVIDENCE.exec(s)
  if (t) return { kind: 'turn', turn: Number(t[1]) }
  const q = FOLLOWUP_EVIDENCE.exec(s)
  if (q) return { kind: 'followup', q: Number(q[1]) }
  if (FILE_EVIDENCE.test(s)) return { kind: 'file', name: s }
  return { kind: 'text', text: s }
}

export type HiddenSummary = { text: string; note: string | null }

/** 자가진단에서 숨은 사례를 보여 주는 문구. 이름은 보이지 않는다 */
export function hiddenSummary(r: Pick<Report, 'hiddenTests'>): HiddenSummary | null {
  const list = r.hiddenTests
  if (!Array.isArray(list) || list.length === 0) return null
  const pass = list.filter((t) => t.passed).length
  return { text: `숨은 테스트 케이스 ${list.length}개 중 ${pass}개 통과`, note: readHiddenNote(r) }
}
