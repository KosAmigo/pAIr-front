// 회차 만들기의 과제 고르기: 트랙(개발/비개발) → 시간 폴더(60·40·20분, 기타) → 과제.
// 검색어가 있으면 폴더를 무시하고 전체에서 찾아 위치(트랙 › 시간)를 함께 보여 준다.
// 고른 과제는 검색창 바로 아래에 고른 순서(= 응시 화면 순서)대로 쌓이고, 합계 시간을 보여 준다.
import { useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight, Folder, Search, X } from "lucide-react";
import { cx } from "../../components/cx";
import type { ConsoleTaskSummary } from "../../consoleApi";
import { FORMAT_NAME, exposureLabels, filterTasks, topCompetencyNames } from "../../data/composeSlots";
import { STATS } from "../../data/stats";
import { ExposureBadge } from "../../components/ExposureBadge";
import { exposureLevelOf } from "../../data/taskExposure";

type Track = "DEV" | "BIZ";
type Bucket = 60 | 40 | 20 | "etc";

/** 회차 하나에 걸 수 있는 과제 수 (백엔드 ExamSessionRequest 와 같다) */
const MAX_SESSION_TASKS = 10;
/** 기업이 주로 보는 회차 길이(분). 합계가 이 값이면 맞다고 알려 준다 */
const TYPICAL_MINUTES = 60;
const BUCKETS: Bucket[] = [60, 40, 20, "etc"];
const TRACKS: Track[] = ["DEV", "BIZ"];

const trackOf = (t: ConsoleTaskSummary): Track =>
  t.track ?? (t.type === "dev" ? "DEV" : "BIZ");
/** AI 로 만든 과제는 20·40·60분뿐이지만, 기본 데이터·손으로 고친 과제는 다른 시간일 수 있어 기타로 모은다 */
const bucketOf = (minutes: number): Bucket =>
  minutes === 60 || minutes === 40 || minutes === 20 ? minutes : "etc";
const trackName = (t: Track) => (t === "DEV" ? "개발" : "비개발");
const bucketName = (b: Bucket) => (b === "etc" ? "기타 시간" : `${b}분`);

const input =
  "h-11 rounded-lg border border-line-strong bg-panel px-3.5 text-[15px] text-text outline-none transition-[border-color,box-shadow] focus:border-brand focus:shadow-[0_0_0_3px_rgb(108_71_255/0.15)]";

export function SessionTaskPicker({
  tasks,
  selected,
  onToggle,
  status,
}: {
  /** 고를 수 있는 과제(공개된 실전 과제) */
  tasks: ConsoleTaskSummary[];
  /** 고른 과제 id (고른 순서) */
  selected: string[];
  onToggle: (id: string) => void;
  /** 불러오는 중·오류 표시. 폴더 자리에 보여 준다 */
  status?: ReactNode;
}) {
  const [q, setQ] = useState("");
  // null 이면 과제가 있는 첫 트랙(개발 우선)·폴더(60분 우선)를 연다
  const [pickedTrack, setTrack] = useState<Track | null>(null);
  const [openBucket, setOpenBucket] = useState<Bucket | null | undefined>(undefined);

  const byId = new Map(tasks.map((t) => [t.id, t]));
  const chosen = selected.map((id) => byId.get(id)).filter((t): t is ConsoleTaskSummary => !!t);
  const total = chosen.reduce((n, t) => n + t.minutes, 0);
  const full = chosen.length >= MAX_SESSION_TASKS;

  const [comp, setComp] = useState<string | null>(null);
  // 역량 칩은 역량 정보가 있는 과제가 하나라도 있을 때만 보인다
  const hasComp = tasks.some((t) => (t.competencies ?? []).length > 0);
  const shown = filterTasks(tasks, "", comp);

  const count = (tr: Track) => shown.filter((t) => trackOf(t) === tr).length;
  const track: Track = pickedTrack ?? TRACKS.find((tr) => count(tr) > 0) ?? "DEV";
  const inTrack = shown.filter((t) => trackOf(t) === track);
  const folders = BUCKETS.map((b) => ({ b, items: inTrack.filter((t) => bucketOf(t.minutes) === b) })).filter(
    (f) => f.items.length > 0,
  );
  const open: Bucket | null = openBucket === undefined ? (folders[0]?.b ?? null) : openBucket;

  const query = q.trim();
  const hits = query ? filterTasks(tasks, query, comp) : [];

  const row = (t: ConsoleTaskSummary, path?: string) => {
    const at = selected.indexOf(t.id);
    const on = at >= 0;
    const blocked = !on && full;
    const names = topCompetencyNames(t.competencies);
    const marks = exposureLabels(t);
    return (
      <li key={t.id} className="flex items-stretch gap-2">
        <button
          type="button"
          role="checkbox"
          aria-checked={on}
          aria-disabled={blocked || undefined}
          onClick={() => !blocked && onToggle(t.id)}
          className={cx(
            "flex min-w-0 flex-1 items-center gap-3 rounded-xl border px-4 py-3 text-left transition-[border-color,box-shadow] duration-150",
            on
              ? "border-brand bg-brand-dim ring-2 ring-brand/20"
              : blocked
                ? "cursor-not-allowed border-line bg-panel opacity-60"
                : "border-line bg-panel hover:border-line-strong hover:shadow-md",
          )}
        >
          {on ? (
            <span className="bg-brand-gradient tnum flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-[12px] font-semibold text-on-accent">
              {at + 1}
            </span>
          ) : (
            <span className="size-6 shrink-0 rounded-full border-2 border-line-strong" aria-hidden />
          )}
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              {t.format && (
                <span className="rounded-md bg-panel-raised px-2 py-0.5 text-[12px] font-bold text-text">
                  {FORMAT_NAME[t.format] ?? t.format}
                </span>
              )}
              <span className="text-[15px] font-semibold text-text [text-wrap:balance]">{t.title}</span>
            </span>
            {path && <span className="block text-[13px] text-text-muted">{path}</span>}
            {(names.length > 0 || marks.length > 0 || exposureLevelOf(t)) && (
              <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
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
              </span>
            )}
          </span>
          <span className="tnum font-mono text-[13px] text-text-muted">{t.minutes}분</span>
          {on && <Check size={18} className="text-brand" aria-hidden />}
        </button>
        <a
          href={`/console/tasks/${encodeURIComponent(t.id)}/preview`}
          target="_blank"
          rel="noreferrer"
          aria-label={`${t.title} 미리보기`}
          className="inline-flex w-[76px] shrink-0 items-center justify-center gap-1 rounded-xl border border-line bg-panel text-[13px] font-medium text-brand transition-colors hover:border-line-strong hover:bg-brand-dim"
        >
          미리보기
        </a>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <label className="relative">
        <span className="sr-only">과제 검색</span>
        <Search
          size={16}
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-faint"
          aria-hidden
        />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="과제 제목이나 요약" className={cx(input, "w-full pl-9")} />
      </label>

      {hasComp && (
        <div role="group" aria-label="역량 필터" className="flex flex-wrap gap-1.5">
          {STATS.map((s) => (
            <button
              key={s.key}
              type="button"
              aria-pressed={comp === s.key}
              onClick={() => setComp(comp === s.key ? null : s.key)}
              className={cx(
                "h-9 rounded-full border px-3.5 text-[13px] font-semibold transition-[border-color,background-color,color,transform] duration-150 active:scale-[0.97]",
                comp === s.key
                  ? "border-brand bg-brand-dim text-brand"
                  : "border-line bg-panel text-text-muted hover:border-line-strong hover:text-text",
              )}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}

      {/* 고른 과제: 고른 순서 = 응시 화면 순서 */}
      <section aria-label="고른 과제">
        {chosen.length ? (
          <>
            <ul className="flex flex-wrap gap-2">
              {chosen.map((t, i) => (
                <li
                  key={t.id}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-brand-dim py-1 pr-1.5 pl-3 text-[13px] text-brand"
                >
                  <span className="tnum font-semibold">{i + 1}</span>
                  <span className="truncate">
                    {t.title} · {t.minutes}분
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggle(t.id)}
                    aria-label={`${t.title} 빼기`}
                    className="flex size-6 shrink-0 items-center justify-center rounded-full hover:bg-brand/15"
                  >
                    <X size={14} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
            <p
              className={cx(
                "tnum mt-2 text-[13px]",
                total === TYPICAL_MINUTES ? "text-signal" : total > TYPICAL_MINUTES ? "text-caution" : "text-text-muted",
              )}
            >
              고른 과제 {chosen.length}/{MAX_SESSION_TASKS} · 합계 {total}분
              {total === TYPICAL_MINUTES ? " (60분 회차에 맞음)" : total > TYPICAL_MINUTES ? " (60분 넘음)" : ""}
              {full && " · 더 고르려면 하나를 빼세요"}
            </p>
          </>
        ) : (
          <p className="text-[13px] text-text-muted">고른 과제가 여기에 순서대로 쌓입니다.</p>
        )}
      </section>

      {status}

      {query ? (
        <div>
          <p className="mb-2 text-[13px] text-text-muted" role="status">
            검색 결과 {hits.length}개 (모든 트랙·시간)
          </p>
          <ul aria-label="과제" className="-m-1 flex max-h-[320px] flex-col gap-2 overflow-auto p-1">
            {hits.map((t) => row(t, `${trackName(trackOf(t))} › ${bucketName(bucketOf(t.minutes))}`))}
            {hits.length === 0 && <li className="py-6 text-center text-[14px] text-text-muted">맞는 과제가 없습니다.</li>}
          </ul>
        </div>
      ) : (
        tasks.length > 0 && (
          <div>
            <div role="radiogroup" aria-label="트랙" className="flex gap-2">
              {TRACKS.map((tr) => (
                <button
                  key={tr}
                  type="button"
                  role="radio"
                  aria-checked={track === tr}
                  onClick={() => {
                    setTrack(tr);
                    setOpenBucket(undefined);
                  }}
                  className={cx(
                    "rounded-lg border px-4 py-2 text-[14px] transition-colors",
                    track === tr
                      ? "border-line-strong bg-panel-sunken font-semibold text-text"
                      : "border-line text-text-muted hover:border-line-strong",
                  )}
                >
                  {trackName(tr)} <span className="tnum text-text-faint">{count(tr)}</span>
                </button>
              ))}
            </div>
            {folders.length === 0 ? (
              <p className="py-6 text-center text-[14px] text-text-muted">
                {trackName(track)} 트랙에 공개된 과제가 없습니다.
              </p>
            ) : (
              <div className="mt-2">
                {folders.map(({ b, items }) => {
                  const expanded = open === b;
                  const picked = items.filter((t) => selected.includes(t.id)).length;
                  const panelId = `task-folder-${track}-${b}`;
                  return (
                    <div key={b} className="border-t border-line">
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-controls={panelId}
                        onClick={() => setOpenBucket(expanded ? null : b)}
                        className="flex w-full items-center gap-2 py-2.5 text-left text-[14px] text-text"
                      >
                        {expanded ? (
                          <ChevronDown size={16} className="text-text-muted" aria-hidden />
                        ) : (
                          <ChevronRight size={16} className="text-text-muted" aria-hidden />
                        )}
                        <Folder size={16} className="text-text-muted" aria-hidden />
                        <span className="font-semibold">{bucketName(b)}</span>
                        <span className="tnum text-[13px] text-text-muted">
                          {items.length}개{picked ? ` · ${picked}개 고름` : ""}
                        </span>
                      </button>
                      {expanded && (
                        <ul
                          id={panelId}
                          aria-label="과제"
                          className="-m-1 mb-2 flex max-h-[320px] flex-col gap-2 overflow-auto p-1 pl-7"
                        >
                          {items.map((t) => row(t))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}
