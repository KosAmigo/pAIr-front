import { Link } from 'react-router-dom'
import { ArchiveRestore, History, Users } from 'lucide-react'
import { cx } from '../../../components/cx'
import { RevealGroup, RevealItem } from '../../../components/fx'
import { FORMAT_NAME } from '../../../data/composeSlots'
import { formatDay, freshLabel, freshToneOf, retiredItems, type ExposureItem, type FreshTone } from '../../../data/taskExposure'
import { TrackTile } from './badges'

const FRESH_TONE: Record<FreshTone, string> = {
  alert: 'border-alert/30 bg-alert/10 text-alert',
  caution: 'border-caution/30 bg-caution/10 text-caution',
  normal: 'border-line bg-panel-raised text-text-muted',
}

/** 자동으로 실전에서 빠진(은퇴한) 과제 목록. 사람이 할 일은 없어서 버튼 없이 보여 주기만 한다. 줄을 누르면 과제 상세 */
export function RetiredPanel({ items }: { items: ExposureItem[] }) {
  const rows = retiredItems(items)
  return (
    <section aria-label="은퇴한 과제" className="flex flex-col gap-3">
      <h2 className="sr-only">은퇴한 과제</h2>
      {rows.length === 0 ? (
        <p data-testid="retired-empty" className="flex h-9 items-center px-1 text-[14px] font-semibold text-text-muted">
          은퇴한 과제가 없어요
        </p>
      ) : (
        <RevealGroup as="ul" className="flex flex-col gap-2.5">
          {rows.map((t) => {
            const tone = freshToneOf(t.freshInSlot)
            return (
              <RevealItem key={t.code} as="li">
                <div
                  data-testid="retired-row"
                  className="relative flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-line bg-panel px-4 py-3.5 shadow-sm transition-[box-shadow,border-color,transform] duration-150 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md"
                >
                  <TrackTile track={t.track} size={40} />
                  <div className="min-w-[220px] flex-1">
                    <h3 className="text-[15px] leading-6 font-bold break-keep text-text">
                      <Link to={`/console/tasks/${encodeURIComponent(t.code)}`} className="rounded-sm outline-offset-4 after:absolute after:inset-0 after:rounded-xl after:content-['']">
                        {t.title}
                      </Link>
                    </h3>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-text-muted">
                      <span className="rounded-md bg-panel-raised px-2 py-0.5 font-bold text-text">{FORMAT_NAME[t.format] ?? t.format}</span>
                      <span className="tnum font-mono">{t.minutes}분</span>
                      <span className="inline-flex items-center gap-1">
                        <Users size={13} aria-hidden />
                        <span className="tnum font-mono">{t.exposureCompanies}</span>개 회사
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <History size={13} aria-hidden />
                        마지막 사용 {formatDay(t.lastUsedAt)}
                      </span>
                      {t.retiredAt && (
                        <span data-testid="retired-at" className="inline-flex items-center gap-1 font-semibold text-text">
                          은퇴 {formatDay(t.retiredAt)}
                        </span>
                      )}
                    </p>
                    <p
                      data-testid="retired-fresh"
                      data-tone={tone}
                      className={cx('tnum mt-2 inline-flex h-7 items-center rounded-full border px-3 text-[13px]', FRESH_TONE[tone], tone === 'normal' ? 'font-medium' : 'font-bold')}
                    >
                      {freshLabel(t.freshInSlot)}
                    </p>
                  </div>
                  {t.selfTaskCode && (
                    <Link
                      to={`/console/tasks/${encodeURIComponent(t.selfTaskCode)}`}
                      data-testid="retired-self-link"
                      className="relative z-10 inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-brand/30 bg-brand-dim px-3 text-[13px] font-bold text-brand transition-[transform,box-shadow] duration-150 hover:shadow-[0_6px_18px_-8px_rgb(108_71_255/0.6)] active:scale-[0.97]"
                    >
                      <ArchiveRestore size={14} aria-hidden />
                      자가진단으로 옮김
                    </Link>
                  )}
                </div>
              </RevealItem>
            )
          })}
        </RevealGroup>
      )}
    </section>
  )
}
