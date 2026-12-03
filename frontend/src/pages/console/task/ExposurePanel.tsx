import { useState } from 'react'
import { Link } from 'react-router-dom'
import { EyeOff, History, Sparkles, Users } from 'lucide-react'
import { cx } from '../../../components/cx'
import { ExposureBadge } from '../../../components/ExposureBadge'
import { RevealGroup, RevealItem } from '../../../components/fx'
import { Button } from '../../../components/ui'
import { FORMAT_NAME } from '../../../data/composeSlots'
import {
  criteriaText,
  formatLastUsed,
  freshLabel,
  freshToneOf,
  genHref,
  sortExposureItems,
  type ExposureItem,
  type ExposureResponse,
  type FreshTone,
} from '../../../data/taskExposure'
import { hideExposedTask } from '../../../data/taskExposureQuery'
import { ConfirmModal } from '../common'
import { TrackTile } from './badges'

const FRESH_TONE: Record<FreshTone, string> = {
  alert: 'border-alert/30 bg-alert/10 text-alert',
  caution: 'border-caution/30 bg-caution/10 text-caution',
  normal: 'border-line bg-panel-raised text-text-muted',
}

/** 관리자 교체 목록: 많이 쓰인 실전 과제를 숨기고 같은 칸의 새 과제를 만들러 간다 */
export function ExposurePanel({ data, panelId, labelledBy }: { data: ExposureResponse; panelId: string; labelledBy: string }) {
  const [target, setTarget] = useState<ExposureItem | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const items = sortExposureItems(data.items)

  const close = () => {
    if (busy) return
    setTarget(null)
    setError(null)
  }
  const confirm = async () => {
    if (!target || busy) return
    setBusy(true)
    setError(null)
    try {
      await hideExposedTask(target.code)
      setTarget(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : '숨기지 못했어요. 잠시 뒤 다시 해 보세요.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section id={panelId} role="tabpanel" aria-labelledby={labelledBy} className="flex flex-col gap-4">
      <p
        data-testid="exposure-criteria"
        className="flex items-center gap-2 rounded-xl border border-line bg-[linear-gradient(135deg,rgb(108_71_255/0.08),rgb(108_71_255/0.01))] px-4 py-3 text-[14px] font-semibold break-keep text-text"
      >
        <Users size={16} className="shrink-0 text-brand" aria-hidden />
        {criteriaText(data.warnCompanies, data.highCompanies)}
      </p>

      <h2 className="sr-only">교체 목록</h2>
      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line-strong bg-panel/70 px-6 py-16 text-center">
          <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-brand-dim text-brand">
            <Sparkles size={26} aria-hidden />
          </span>
          <p className="text-[16px] font-semibold break-keep text-text">교체할 과제가 없어요. 모든 과제가 아직 새로워요.</p>
        </div>
      ) : (
        <RevealGroup as="ul" className="flex flex-col gap-2.5">
          {items.map((t) => {
            const tone = freshToneOf(t.freshInSlot)
            const hidden = t.status === 'HIDDEN'
            return (
              <RevealItem key={t.code} as="li">
                <div
                  data-testid="exposure-row"
                  className={cx(
                    'flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border bg-panel px-4 py-3.5 shadow-sm transition-[box-shadow,border-color,transform] duration-150 hover:-translate-y-0.5 hover:shadow-md',
                    t.exposure === 'HIGH' ? 'border-alert/30' : t.exposure === 'WARN' ? 'border-caution/30' : 'border-line',
                  )}
                >
                  <TrackTile track={t.track} size={40} />
                  <div className="min-w-[220px] flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[15px] leading-6 font-bold break-keep text-text">{t.title}</h3>
                      <ExposureBadge task={t} />
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-text-muted">
                      <span className="rounded-md bg-panel-raised px-2 py-0.5 font-bold text-text">{FORMAT_NAME[t.format] ?? t.format}</span>
                      <span className="tnum font-mono">{t.minutes}분</span>
                      <span className="inline-flex items-center gap-1">
                        <Users size={13} aria-hidden />
                        <span className="tnum font-mono">{t.exposureCompanies}</span>개 회사
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <History size={13} aria-hidden />
                        {formatLastUsed(t.lastUsedAt)}
                      </span>
                    </p>
                    <p
                      data-testid="exposure-fresh"
                      data-tone={tone}
                      className={cx('tnum mt-2 inline-flex h-7 items-center rounded-full border px-3 text-[13px]', FRESH_TONE[tone], tone === 'normal' ? 'font-medium' : 'font-bold')}
                    >
                      {freshLabel(t.freshInSlot)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Link
                      to={genHref(t)}
                      className="inline-flex h-10 w-[116px] items-center justify-center gap-1.5 rounded-lg border border-brand/30 bg-brand-dim text-[13px] font-bold text-brand transition-[transform,box-shadow] duration-150 hover:shadow-[0_6px_18px_-8px_rgb(108_71_255/0.6)] active:scale-[0.97]"
                    >
                      <Sparkles size={14} aria-hidden />
                      같은 칸 생성
                    </Link>
                    {hidden ? (
                      <span className="inline-flex h-10 w-[92px] items-center justify-center gap-1.5 rounded-lg bg-panel-raised text-[13px] font-semibold text-text-faint">
                        <EyeOff size={14} aria-hidden />
                        숨김
                      </span>
                    ) : (
                      <Button variant="secondary" className="w-[92px] gap-1.5" onClick={() => setTarget(t)} aria-label={`${t.title} 숨기기`}>
                        <EyeOff size={14} aria-hidden />
                        숨기기
                      </Button>
                    )}
                  </div>
                </div>
              </RevealItem>
            )
          })}
        </RevealGroup>
      )}

      {target && (
        <ConfirmModal
          title="이 과제를 숨길까요?"
          confirm="숨기기"
          danger
          disabled={busy}
          error={error}
          onConfirm={() => void confirm()}
          onClose={close}
          body={
            <p className="text-[15px] leading-6 break-keep text-text-muted">
              <strong className="font-bold text-text">{target.title}</strong>을 숨기면 새 회차의 빠른 구성과 직접 고르기에서 빠져요. 이미 쓰는 회차는 그대로예요.
            </p>
          }
        />
      )}
    </section>
  )
}
