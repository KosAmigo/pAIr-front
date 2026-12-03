// 회차 만들기의 빠른 구성: 직무, 총 시간, 중점을 고르면 칸마다 과제를 채워 주고 '다른 과제로' 로 바꾼다.
// 칸 상태와 제외 id 계산은 data/composeSlots.ts 의 순수 함수가 맡는다.
import { useRef, useState } from "react";
import { Check, CircleAlert, ExternalLink, Loader2, RefreshCw, TriangleAlert } from "lucide-react";
import { cx } from "../../components/cx";
import { ExposureBadge } from "../../components/ExposureBadge";
import { HIGH_FILLED_NOTICE, hasHighInSlots } from "../../data/taskExposure";
import { ErrorState } from "../../components/ErrorState";
import { consoleApi, type ComposeOptions } from "../../consoleApi";
import {
  FORMAT_NAME,
  canSuggest,
  composedIds,
  excludeTaskIds,
  exposureLabels,
  replaceSlot,
  slotsFromResponse,
  topCompetencyNames,
  totalMinutesOf,
  type ComposeSlot,
  type ComposeTask,
} from "../../data/composeSlots";

export type ComposeResult = { tasks: ComposeTask[]; ids: string[]; focus: string };

const chip =
  "h-10 rounded-lg border px-4 text-[14px] font-semibold transition-[border-color,background-color,color,transform] duration-150 active:scale-[0.97]";
const chipOn = "border-transparent bg-brand-gradient text-on-accent shadow-[0_4px_14px_-4px_rgb(108_71_255/0.55)]";
const chipOff = "border-line bg-panel text-text-muted hover:border-line-strong hover:text-text";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function SessionQuickCompose({
  options,
  onChange,
}: {
  options: ComposeOptions;
  /** 칸이 바뀔 때마다 지금 칸들이 고른 과제를 알린다 */
  onChange: (result: ComposeResult) => void;
}) {
  const [job, setJob] = useState<string | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [slots, setSlots] = useState<ComposeSlot[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const report = (next: ComposeSlot[], f: string) =>
    onChange({
      tasks: next.flatMap((s) => (s.task ? [s.task] : [])),
      ids: composedIds(next),
      focus: f,
    });

  const suggest = async (j: string | null, t: number | null, f: string | null) => {
    if (!canSuggest(j, t, f) || !j || !t || !f) return;
    const mine = ++seq.current;
    setLoading(true);
    setBusy(null);
    setError(null);
    try {
      const res = await consoleApi.composeSuggest({ job: j, totalMinutes: t, focus: f });
      if (mine !== seq.current) return;
      const next = slotsFromResponse(res);
      setSlots(next);
      report(next, f);
    } catch (e) {
      if (mine === seq.current) setError(errText(e));
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  };

  const pick = (j: string | null, t: number | null, f: string | null) => {
    setJob(j);
    setTotal(t);
    setFocus(f);
    void suggest(j, t, f);
  };

  const other = async (index: number) => {
    if (!slots || !job || !total || !focus || busy != null) return;
    const mine = seq.current;
    setBusy(index);
    setError(null);
    try {
      const res = await consoleApi.composeNext({
        job,
        totalMinutes: total,
        focus,
        index,
        excludeTaskIds: excludeTaskIds(slots),
      });
      if (mine !== seq.current) return;
      const next = replaceSlot(slots, index, res.task, res.candidates);
      setSlots(next);
      report(next, focus);
    } catch (e) {
      if (mine === seq.current) setError(errText(e));
    } finally {
      if (mine === seq.current) setBusy(null);
    }
  };

  const sum = slots ? totalMinutesOf(slots) : 0;

  return (
    <div className="flex flex-col gap-5" data-testid="quick-compose">
      <div className="flex flex-col gap-2">
        <p className="text-[14px] font-semibold text-text">직무</p>
        <div role="radiogroup" aria-label="직무" className="flex flex-wrap gap-2">
          {options.jobs.map((j) => (
            <button
              key={j.key}
              type="button"
              role="radio"
              aria-checked={job === j.key}
              onClick={() => pick(j.key, total, focus)}
              className={cx(chip, job === j.key ? chipOn : chipOff)}
            >
              {j.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-[14px] font-semibold text-text">총 시간</p>
        <div role="radiogroup" aria-label="총 시간" className="flex flex-wrap gap-2">
          {options.totals.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={total === t}
              onClick={() => pick(job, t, focus)}
              className={cx(chip, "tnum min-w-[72px]", total === t ? chipOn : chipOff)}
            >
              {t}분
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-[14px] font-semibold text-text">중점</p>
        <div role="radiogroup" aria-label="중점" className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {options.focuses.map((f) => (
            <button
              key={f.key}
              type="button"
              role="radio"
              aria-checked={focus === f.key}
              onClick={() => pick(job, total, f.key)}
              className={cx(
                "relative flex flex-col gap-1 rounded-xl border px-4 py-3 text-left transition-[border-color,box-shadow,background-color,transform] duration-150 active:scale-[0.98]",
                focus === f.key
                  ? "border-brand bg-[linear-gradient(135deg,rgb(108_71_255/0.14),rgb(108_71_255/0.03))] shadow-[0_8px_24px_-12px_rgb(108_71_255/0.5)] ring-2 ring-brand/20"
                  : "border-line bg-panel hover:border-line-strong hover:shadow-md",
              )}
            >
              <span className={cx("flex items-center gap-1.5 text-[15px] font-bold", focus === f.key ? "text-brand" : "text-text")}>
                {f.label}
                {focus === f.key && <Check size={16} aria-hidden />}
              </span>
              <span className="text-[13px] leading-5 break-keep text-text-muted [text-wrap:pretty]">{f.description}</span>
            </button>
          ))}
        </div>
      </div>

      {error && <ErrorState compact message={error} onRetry={() => void suggest(job, total, focus)} />}

      {!canSuggest(job, total, focus) && (
        <p className="text-[13px] text-text-muted">직무, 총 시간, 중점을 모두 고르면 과제를 채워 드려요.</p>
      )}

      {loading && (
        <div className="flex flex-col gap-2">
          <p role="status" className="flex items-center gap-2 text-[14px] text-text-muted">
            <Loader2 size={16} className="animate-spin" aria-hidden /> 과제를 구성하는 중
          </p>
          {/* 칸 수만큼 자리를 먼저 잡아 두어 결과가 나올 때 화면이 밀리지 않게 한다 */}
          <ol aria-hidden className="flex flex-col gap-2">
            {Array.from({ length: (job && total && options.slots[job]?.[String(total)]?.length) || 2 }, (_, i) => (
              <li key={i} className="h-[104px] animate-pulse rounded-xl border border-line bg-panel-raised" />
            ))}
          </ol>
        </div>
      )}

      {slots && !loading && (
        <section aria-label="구성된 과제" aria-live="polite" className="flex flex-col gap-2">
          <p className="tnum text-[13px] text-text-muted">
            {slots.length}칸 합계 {sum}분
          </p>
          <ol className="flex flex-col gap-2">
            {slots.map((s) => (
              <SlotCard key={s.index} slot={s} busy={busy === s.index} locked={busy != null} onOther={() => void other(s.index)} />
            ))}
          </ol>
          {hasHighInSlots(slots) && (
            <p
              data-testid="compose-high-notice"
              className="step-in flex items-start gap-2 rounded-xl border border-alert/25 bg-[linear-gradient(135deg,rgb(204_38_54/0.10),rgb(204_38_54/0.02))] px-4 py-3 text-[14px] leading-6 font-semibold break-keep text-alert"
            >
              <TriangleAlert size={16} className="mt-1 shrink-0" aria-hidden />
              {HIGH_FILLED_NOTICE}
            </p>
          )}
        </section>
      )}
    </div>
  );
}

function SlotCard({
  slot,
  busy,
  locked,
  onOther,
}: {
  slot: ComposeSlot;
  busy: boolean;
  locked: boolean;
  onOther: () => void;
}) {
  const t = slot.task;
  const names = topCompetencyNames(t?.competencies);
  const marks = t ? exposureLabels(t) : [];
  return (
    <li
      data-testid="compose-slot"
      // 칸이 위에서부터 차례로 나타난다(칸 사이 70ms). 앞쪽 지연 동안은 숨겨 둔다
      style={{ animationDelay: `${Math.min(slot.index, 6) * 70}ms`, animationFillMode: "backwards" }}
      className={cx(
        "step-in flex items-start gap-3 rounded-xl border px-4 py-3",
        t ? "border-line bg-panel" : "border-dashed border-line-strong bg-panel-sunken",
      )}
    >
      <span
        className={cx(
          "tnum mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-[12px] font-semibold",
          t ? "bg-brand-gradient text-on-accent" : "bg-panel-raised text-text-muted",
        )}
      >
        {slot.index + 1}
      </span>
      {/* 다른 과제로 바뀌면 key 가 달라져 내용만 다시 나타난다 */}
      <div key={t?.id ?? "empty"} className="step-in min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-panel-raised px-2 py-0.5 text-[12px] font-bold text-text">{FORMAT_NAME[slot.format]}</span>
          <span className="tnum font-mono text-[13px] text-text-muted">{slot.minutes}분</span>
        </div>
        {t ? (
          <>
            <p className="mt-1.5 text-[15px] font-bold text-text [text-wrap:balance]">{t.title}</p>
            {t.summary && <p className="mt-0.5 truncate text-[13px] text-text-muted" title={t.summary}>{t.summary}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <ExposureBadge task={t} />
              {names.map((n) => (
                <span key={n} className="rounded-full bg-brand-dim px-2.5 py-0.5 text-[12px] font-semibold text-brand">
                  {n}
                </span>
              ))}
              {marks.map((m) => (
                <span key={m} className="rounded-full border border-line px-2.5 py-0.5 text-[12px] font-medium text-text-muted">
                  {m}
                </span>
              ))}
            </div>
          </>
        ) : (
          <p className="mt-1.5 flex items-center gap-1.5 text-[14px] font-semibold text-text-muted">
            <CircleAlert size={16} className="shrink-0" aria-hidden />
            이 조건의 과제가 없어요. 직접 고르기에서 골라 주세요
          </p>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <button
          type="button"
          onClick={onOther}
          disabled={locked}
          className="inline-flex h-10 w-[124px] items-center justify-center gap-1.5 rounded-lg border border-line-strong bg-panel text-[13px] font-semibold text-text transition-[border-color,color,transform] duration-150 hover:border-brand hover:text-brand active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <RefreshCw size={14} aria-hidden />}
          다른 과제로
        </button>
        {t && (
          <a
            href={`/console/tasks/${encodeURIComponent(t.id)}/preview`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 w-[124px] items-center justify-center gap-1 rounded-lg text-[13px] font-semibold text-brand transition-colors hover:bg-brand-dim"
          >
            미리보기 <ExternalLink size={12} aria-hidden />
          </a>
        )}
      </div>
    </li>
  );
}
