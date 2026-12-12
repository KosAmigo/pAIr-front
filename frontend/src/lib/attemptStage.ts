/** 서버가 알려 준 응시 상태에 화면 단계를 맞춘다. 상태의 원본은 서버다 */
export type StageSync = { kind: 'stage'; stage: 'solve' | 'followup' } | { kind: 'done' }

/** 모르는 상태이면 null(화면을 건드리지 않는다) */
export function stageFromStatus(status: string): StageSync | null {
  switch (status) {
    case 'SOLVING':
      return { kind: 'stage', stage: 'solve' }
    case 'FOLLOWUP':
      return { kind: 'stage', stage: 'followup' }
    case 'SCORING':
    case 'DONE':
    case 'ERROR':
      return { kind: 'done' }
    default:
      return null
  }
}

/** 화면 단계와 서버 상태가 어긋났을 때 응시자에게 보일 안내. 어긋나지 않았으면 null */
export function mismatchNotice(current: 'solve' | 'followup', synced: StageSync | null): string | null {
  if (!synced || synced.kind === 'done') return null
  if (synced.stage === current) return null
  return synced.stage === 'followup'
    ? '이미 제출되어 후속 질문 단계로 넘어갑니다.'
    : '제출이 완료되지 않았습니다. 풀이를 확인하고 다시 제출해 주세요.'
}

/** 제출 버튼을 막아야 하는 이유. 막을 일이 없으면 null */
export function submitBlockReason(s: { running: boolean; chatBusy: boolean; editBusy: boolean; busy: boolean }): string | null {
  if (s.running) return '실행이 끝난 뒤 제출할 수 있습니다'
  if (s.chatBusy || s.editBusy) return 'AI 답변이 끝난 뒤 제출할 수 있습니다'
  if (s.busy) return '처리 중입니다'
  return null
}
