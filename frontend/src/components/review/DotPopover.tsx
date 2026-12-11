import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, RotateCcw } from 'lucide-react'
import type { Checkpoint } from '../../api'
import { Button, ButtonLink } from '../ui'
import { useCreditGate } from '../../data/useCreditGate'
import { CREDIT_PRICES } from '../../lib/creditPrices'
import { useRollback } from '../replay/useRollback'
import { turnTag } from './shared'

/** 점(질문 시점)의 화면 위치 */
export type Anchor = { left: number; top: number; bottom: number; width: number }

const WIDTH = 300
const HEIGHT_GUESS = 190

/**
 * 갈래 선 위의 점을 눌렀을 때 그 자리에서 뜨는 "여기서 다시 풀기" 확인 창.
 * 서랍(NodeDrawer)은 변형이 걸린 영역 밖에 그려야 위치가 맞아서 body 로 꺼내 그린다.
 */
export function DotPopover({ laneName, cp, anchor, onClose }: { laneName: string; cp: Checkpoint; anchor: Anchor; onClose: () => void }) {
  const rb = useRollback()
  const gate = useCreditGate()
  const cost = CREDIT_PRICES.rollback
  const short = gate.applies && gate.balance != null && gate.balance < cost
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const left = Math.min(Math.max(8, anchor.left + anchor.width / 2 - WIDTH / 2), window.innerWidth - WIDTH - 8)
  const below = anchor.bottom + 10 + HEIGHT_GUESS < window.innerHeight
  const style = below ? { left, top: anchor.bottom + 10 } : { left, top: anchor.top - 10, transform: 'translateY(-100%)' }

  return createPortal(
    <>
      <div className="fixed inset-0 z-[55]" aria-hidden onClick={onClose} />
      <div
        role="dialog"
        aria-label={`${laneName} ${turnTag(cp.turnNo)} 질문 시점에서 다시 풀기`}
        aria-describedby="rollback-body"
        className="fixed z-[56] rounded-xl border border-line bg-panel p-4 shadow-lg"
        style={{ ...style, width: WIDTH }}
      >
        <p className="label">CHECKPOINT</p>
        <h3 className="text-[15px] font-semibold text-text">
          {laneName} · {turnTag(cp.turnNo)} 질문 시점
        </h3>
        {cp.label && <p className="mt-0.5 truncate text-[13px] text-text-muted">{cp.label}</p>}
        <p id="rollback-body" className="mt-2 text-[14px] leading-5 text-text">
          이 질문을 보낸 순간의 코드와 그 앞 대화로 새 풀이를 시작해요. 지금 풀이는 그대로 남아요.
          {gate.applies && (
            <>
              {' '}
              <b className="tnum">{cost.toLocaleString()} 크레딧</b>이 쓰여요.
            </>
          )}
        </p>
        {gate.applies && (
          <dl className="tnum mt-2 space-y-1 rounded-md bg-panel-raised px-3 py-2 text-[13px]">
            <div className="flex justify-between gap-3">
              <dt className="text-text-muted">지금 잔액</dt>
              <dd className={short ? 'font-semibold text-alert' : 'font-semibold text-text'}>
                {gate.balance == null ? '확인 중' : gate.balance.toLocaleString()}
              </dd>
            </div>
            {gate.balance != null && !short && (
              <div className="flex justify-between gap-3">
                <dt className="text-text-muted">쓰고 난 뒤 잔액</dt>
                <dd className="font-semibold text-text">{(gate.balance - cost).toLocaleString()}</dd>
              </div>
            )}
          </dl>
        )}
        {rb.error && (
          <p role="alert" className="mt-2 rounded-md border border-alert/30 bg-alert/8 px-3 py-2 text-[13px] text-text">
            {rb.error}
          </p>
        )}
        <div className="mt-3 flex justify-end gap-2">
          <Button size="sm" variant="ghost" disabled={rb.busy} onClick={onClose}>
            취소
          </Button>
          {short ? (
            <ButtonLink to="/credits" size="sm" variant="primary">
              충전하러 가기
            </ButtonLink>
          ) : (
            <Button size="sm" variant="primary" disabled={rb.busy} onClick={() => void rb.run(cp.checkpointId)}>
              {rb.busy ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <RotateCcw size={14} aria-hidden />}
              {gate.applies ? `확인, ${cost.toLocaleString()} 크레딧 사용` : '여기서 다시 풀기'}
            </Button>
          )}
        </div>
      </div>
    </>,
    document.body,
  )
}
