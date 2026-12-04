import { useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarClock,
  Camera,
  CircleAlert,
  Download,
  FileSpreadsheet,
  Info,
  Loader2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { StageSection } from "../../components/fx";
import { cx } from "../../components/cx";
import { DateField, TimeField } from "../../components/PickerFields";
import { useConsoleCrumbs } from "../../components/consoleCrumbs";
import { PageHeader } from "../../components/SelfShell";
import { Button } from "../../components/ui";
import { useAuth } from "../../auth/auth";
import { ErrorState } from "../../components/ErrorState";
import {
  companyLabel,
  parseParticipantsCsv,
  useLoad,
  type CsvRow,
} from "../../data/consoleSessions";
import { consoleApi } from "../../consoleApi";
import { companyApi } from "../../company/companyApi";
import { Select } from "../../components/Select";
import { useMyCompanyId, useNow } from "./format";
import {
  SERVER_VISION_NOTICE, SERVER_VISION_TIGHT_WARNING, isTightForServerStart,
} from "./visionServerView";
import { Loading } from "./Loading";
import { ScoringModePicker } from "../../components/ScoringModePicker";
import { CandidateSummaryToggle } from "../../components/CandidateSummaryToggle";
import { DEFAULT_SCORING_MODE, type ScoringMode } from "./scoringMode";
import { SessionTaskPicker } from "./SessionTaskPicker";
import { groupVariants } from "../../data/taskBoard";
import { useFileDrop } from "../../components/useFileDrop";
import { applyComposed } from "../../data/composeSlots";
import { composeTaskToSummary, useSessionComposeOptions } from "../../data/sessionCompose";
import { SessionQuickCompose, type ComposeResult } from "./SessionQuickCompose";

const input =
  "h-11 rounded-lg border border-line-strong bg-panel px-3.5 text-[15px] text-text outline-none transition-[border-color,box-shadow] focus:border-brand focus:shadow-[0_0_0_3px_rgb(108_71_255/0.15)]";
const p2 = (n: number) => String(n).padStart(2, "0");
const toDate = (d: Date) =>
  `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const toTime = (d: Date) => `${p2(d.getHours())}:${p2(d.getMinutes())}`;

export default function ConsoleSessionNew() {
  useConsoleCrumbs(["회차 만들기"]);
  const nav = useNavigate();
  const { user } = useAuth();
  const mine = useMyCompanyId();
  const taskList = useLoad("console-tasks", () => consoleApi.tasks().then(groupVariants));
  const composeOptions = useSessionComposeOptions();
  // 빠른 구성: 선택지를 받으면 탭이 생기고, 실패(404 등)하면 직접 고르기만 보인다
  const quickOn = composeOptions.isSuccess;
  const [mode, setMode] = useState<"quick" | "manual">("quick");
  const [composed, setComposed] = useState<ComposeResult | null>(null);
  const composedRef = useRef<ComposeResult | null>(null);
  const baseOpen = (taskList.data ?? []).filter(
    (t) => t.status === "OPEN" && t.usage === "LIVE",
  );
  // 빠른 구성이 고른 과제가 목록에 없으면(드문 경우) 칸이 준 정보로 채운다
  const open = [
    ...baseOpen,
    ...(composed?.tasks ?? [])
      .filter((t) => !baseOpen.some((b) => b.id === t.id))
      .map(composeTaskToSummary),
  ];
  const [taskIds, setTaskIds] = useState<string[]>([]);
  const chosen = taskIds
    .map((id) => open.find((t) => t.id === id)!)
    .filter(Boolean);
  const totalMin = chosen.reduce((n, t) => n + t.minutes, 0);
  const toggleTask = (id: string) => {
    setTaskIds((ids) =>
      ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
    );
    setEnd(null);
  };
  const onComposed = (next: ComposeResult) => {
    const prev = composedRef.current?.ids ?? [];
    composedRef.current = next;
    setTaskIds((ids) => applyComposed(ids, prev, next.ids));
    setComposed(next);
    setEnd(null);
  };
  const [csv, setCsv] = useState<{
    file: File;
    name: string;
    rows: CsvRow[];
    xlsx: boolean;
  } | null>(null);
  const csvBad = csv ? csv.rows.filter((r) => r.error).length : 0;
  const csvOk = csv ? csv.rows.length - csvBad : 0;
  const readCsv = (f: File | undefined) => {
    if (!f) return;
    // 엑셀(.xlsx)은 서버가 읽는다. 미리 보기 없이 회차를 만들 때 올리고, 잘못된 행은 대상자 탭에서 알려 준다
    if (f.name.toLowerCase().endsWith(".xlsx")) {
      setCsv({ file: f, name: f.name, rows: [], xlsx: true });
      return;
    }
    f.text().then((text) =>
      setCsv({
        file: f,
        name: f.name,
        rows: parseParticipantsCsv(text),
        xlsx: false,
      }),
    );
  };
  const drop = useFileDrop(readCsv);
  const [templateError, setTemplateError] = useState<string | null>(null);
  const downloadTemplate = () => {
    setTemplateError(null);
    consoleApi.templateXlsxUrl().then(
      (url) => {
        const a = document.createElement("a");
        a.href = url;
        a.download = "대상자_양식.xlsx";
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      (e: unknown) =>
        setTemplateError(e instanceof Error ? e.message : String(e)),
    );
  };
  // 관리자는 회사 목록에서 이름으로 고른다(값은 회사 번호지만 화면에는 내지 않는다). 기업 회원은 백엔드가 로그인한 회사로 정한다
  // 관리자만 회사 목록을 받는다(회사 관리 화면과 같은 키)
  const companyList = useLoad(user?.role === "ADMIN" ? "admin-companies" : null, companyApi.companies);
  const [company, setCompany] = useState<string>(
    mine != null && mine > 0 ? String(mine) : "",
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [openedAt] = useState(() => Date.now());
  const [date, setDate] = useState(() =>
    toDate(new Date(openedAt + 24 * 3600_000)),
  );
  const [start, setStart] = useState("14:00");
  const [end, setEnd] = useState<string | null>(null);
  const [proctoring, setProctoring] = useState(true);
  // 서버 추론 감독: 회차를 만드는 매니저가 고른다. 감독을 끄면 보내지 않는다
  const [serverVision, setServerVision] = useState(false);
  const [scoringMode, setScoringMode] = useState<ScoringMode>(DEFAULT_SCORING_MODE);
  const [candidateSummaryVisible, setCandidateSummaryVisible] = useState(false);
  const [tried, setTried] = useState(false);

  const startAt = new Date(`${date}T${start}`);
  const nowMs = useNow(60_000);
  const autoEnd = chosen.length
    ? toTime(new Date(startAt.getTime() + totalMin * 60_000))
    : "15:00";
  const endStr = end ?? autoEnd;
  const endAt = new Date(`${date}T${endStr}`);
  const spanMin = Math.round((endAt.getTime() - startAt.getTime()) / 60_000);
  const errors = {
    task: !chosen.length ? "과제를 하나 이상 고르세요" : null,
    csv: csvBad
      ? `CSV에 오류가 있는 행이 ${csvBad}개 있습니다. 고친 파일을 다시 올리세요`
      : null,
    title: !title.trim() ? "회차 이름을 입력하세요" : null,
    company:
      user?.role === "ADMIN" && !(Number(company) > 0)
        ? "회차를 열 회사를 고르세요"
        : null,
    time: isNaN(startAt.getTime())
      ? "시작 일시를 입력하세요"
      : startAt.getTime() < openedAt
        ? "시작 시각이 지났습니다"
        : spanMin <= 0
          ? "종료가 시작보다 늦어야 합니다"
          : null,
  };
  const short = chosen.length > 0 && spanMin > 0 && spanMin < totalMin;

  return (
    <>
      <PageHeader label="NEW SESSION" title="회차 만들기" />
      {/* 과제 만들기와 같은 틀: 왼쪽 유리 폼, 오른쪽 스포트라이트 미리보기(고른 값이 바로 반영) */}
      <div className="mx-auto w-full max-w-[1240px] px-8 pt-6 pb-12">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              setTried(true);
              if (
                saving ||
                Object.values(errors).some(Boolean) ||
                !chosen.length
              )
                return;
              setSaving(true);
              setSaveError(null);
              const create = async () => {
                const s = await consoleApi.createSession({
                  companyId:
                    user?.role === "ADMIN" ? Number(company) : undefined,
                  taskIds: chosen.map((t) => t.id),
                  title: title.trim(),
                  startsAt: startAt.toISOString(),
                  endsAt: endAt.toISOString(),
                  proctoring,
                  scoringMode,
                  candidateSummaryVisible,
                  ...(quickOn && composed?.focus ? { focus: composed.focus } : {}),
                  ...(proctoring && serverVision
                    ? { serverVision: true }
                    : {}),
                });
                let csvError: string | null = null;
                if (csv && (csvOk || csv.xlsx))
                  await consoleApi
                    .importCsv(s.id, csv.file, false)
                    .catch(
                      (e: unknown) =>
                        (csvError = e instanceof Error ? e.message : String(e)),
                    );
                nav(`/console/sessions/${s.id}?tab=participants`, {
                  state: csvError ? { csvError } : undefined,
                });
              };
              create().catch((e: unknown) => {
                setSaving(false);
                setSaveError(e instanceof Error ? e.message : String(e));
              });
            }}
            className="glass step-in flex flex-col gap-7 rounded-2xl bg-white/90! p-7 shadow-md!"
          >
            {user?.role === "ADMIN" && (
              <Section n={0} title="회사" error={tried ? errors.company : null}>
                {companyList.data && companyList.data.length > 0 ? (
                  <Select
                    value={company}
                    ariaLabel="회사"
                    className="w-72"
                    options={[
                      { value: "", label: "회사를 고르세요" },
                      ...companyList.data.map((c) => ({ value: String(c.id), label: c.name })),
                    ]}
                    onChange={(v) => setCompany(String(v))}
                  />
                ) : (
                  <p className="-mt-1 text-[13px] text-text-muted">
                    {companyList.loading ? "회사 목록을 불러오는 중입니다." : "등록된 회사가 없습니다. 회사 화면에서 도입 문의를 승인하세요."}
                  </p>
                )}
              </Section>
            )}

            <Section n={1} title="과제" error={tried ? errors.task : null}>
              <p className="-mt-1 text-[13px] text-text-muted">
                공개된 기업용 과제만 고를 수 있습니다. 여러 개를 고르면 응시자가
                회차 시간 안에서 자유롭게 오가며 풀고, 과제마다 따로 제출합니다.
                고른 순서가 응시 화면 순서입니다.
              </p>
              {composeOptions.isLoading && (
                <Loading text="과제 고르기를 준비하는 중" className="py-6" />
              )}
              {quickOn && (
                <div
                  role="tablist"
                  aria-label="과제 고르는 방식"
                  className="flex gap-1 rounded-xl bg-panel-raised p-1"
                >
                  {(
                    [
                      ["quick", "빠른 구성"],
                      ["manual", "직접 고르기"],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={mode === key}
                      onClick={() => setMode(key)}
                      className={cx(
                        "h-11 flex-1 rounded-lg text-[14px] font-bold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.98]",
                        mode === key
                          ? "bg-panel text-brand shadow-[0_2px_10px_-2px_rgb(108_71_255/0.35)]"
                          : "text-text-muted hover:text-text",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
              {quickOn && composeOptions.data && (
                <div hidden={mode !== "quick"} role="tabpanel" aria-label="빠른 구성">
                  <SessionQuickCompose
                    options={composeOptions.data}
                    onChange={onComposed}
                  />
                  {chosen.length > 0 && (
                    <p className="tnum mt-3 text-[13px] text-text-muted">
                      회차에 담긴 과제 {chosen.length}개, 합계 {totalMin}분. 직접 고르기에서 더 고칠 수 있어요.
                    </p>
                  )}
                </div>
              )}
              {!composeOptions.isLoading && (
                <div hidden={quickOn && mode !== "manual"} role={quickOn ? "tabpanel" : undefined} aria-label={quickOn ? "직접 고르기" : undefined}>
                  <SessionTaskPicker
                    tasks={open}
                    selected={taskIds}
                    onToggle={toggleTask}
                    status={
                      <>
                        {taskList.error && (
                          <ErrorState
                            compact
                            message={taskList.error}
                            onRetry={taskList.reload}
                          />
                        )}
                        {taskList.loading && (
                          <Loading text="과제를 불러오는 중" className="py-6" />
                        )}
                        {taskList.data && open.length === 0 && (
                          <p className="py-6 text-center text-[14px] text-text-muted">
                            공개된 과제가 없습니다.
                          </p>
                        )}
                      </>
                    }
                  />
                </div>
              )}
            </Section>

            <Section
              n={2}
              title="회차 이름"
              error={tried ? errors.title : null}
            >
              <input
                aria-label="회차 이름"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={100}
                placeholder="예: 2026 하반기 백엔드 신입 실전"
                className={cx(input, "w-full")}
              />
            </Section>

            <Section n={3} title="일시" error={tried ? errors.time : null}>
              <div className="flex flex-wrap items-center gap-2">
                <DateField label="날짜" value={date} onChange={setDate} />
                <TimeField label="시작 시각" value={start} onChange={setStart} />
                <span className="text-text-muted">–</span>
                <TimeField label="종료 시각" value={endStr} onChange={setEnd} />
                {spanMin > 0 && (
                  <span className="tnum font-mono text-[13px] text-text-muted">
                    {spanMin}분
                  </span>
                )}
              </div>
              <p className="text-[13px] text-text-muted">
                시간은 과제별이 아니라 회차 전체입니다. 응시자는 모두 같은
                시각에 시작하고, 종료 시각에 남은 과제가 자동으로 제출됩니다.
                종료 시각은 고른 과제 시간의 합만큼 자동으로 채워집니다.
              </p>
              {short && (
                <p className="flex items-center gap-1.5 text-[13px] text-caution">
                  <CircleAlert size={14} aria-hidden /> 고른 과제 시간의 합(
                  {totalMin}분)보다 짧습니다.
                </p>
              )}
            </Section>

            <Section n={4} title="대상자 CSV" error={tried ? errors.csv : null}>
              <p className="-mt-1 text-[13px] leading-5 text-text-muted">
                사이트 양식(이름,이메일)에 맞춘 CSV를 올리면 사람마다 다른 입장
                링크가 메일로 나갑니다. 지금 올리지 않으면 회차를 만든 뒤 대상자
                탭에서 등록할 수 있습니다.
              </p>
              <div
                {...drop.dropProps}
                className={`flex flex-wrap items-center gap-2 rounded-lg ${drop.dragging ? "bg-brand-dim ring-2 ring-brand/50 ring-offset-4 ring-offset-panel" : ""}`}
              >
                <label className="relative inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-brand/50 bg-brand-dim px-4 text-[14px] font-semibold text-brand hover:border-brand">
                  <Upload size={16} aria-hidden /> 엑셀·CSV 올리기
                  <input
                    type="file"
                    accept=".csv,.xlsx,text/csv"
                    className="sr-only"
                    onChange={(e) => readCsv(e.target.files?.[0])}
                  />
                </label>
                <button
                  type="button"
                  onClick={downloadTemplate}
                  className="inline-flex h-10 items-center gap-2 rounded-lg px-3 text-[14px] font-medium text-text-muted hover:bg-panel-raised hover:text-text"
                >
                  <Download size={16} aria-hidden /> 엑셀 양식 내려받기
                </button>
              </div>
              {drop.dragging && (
                <p className="text-[13px] font-medium text-brand">
                  여기에 놓으면 엑셀·CSV를 올립니다.
                </p>
              )}
              {drop.error && (
                <p role="alert" className="text-[13px] text-alert">
                  {drop.error}
                </p>
              )}
              {templateError && (
                <p role="alert" className="text-[13px] text-alert">
                  {templateError}
                </p>
              )}
              {csv && (
                <div className="overflow-hidden rounded-xl border border-line">
                  <div className="flex items-center gap-2 border-b border-line bg-panel-raised px-4 py-2.5 text-[14px]">
                    <FileSpreadsheet
                      size={16}
                      className="text-brand"
                      aria-hidden
                    />
                    <span className="truncate font-mono text-[13px] text-text">
                      {csv.name}
                    </span>
                    {!csv.xlsx && (
                      <span className="tnum ml-auto font-mono text-[13px] text-signal">
                        정상 {csvOk}
                      </span>
                    )}
                    {!csv.xlsx && (
                      <span
                        className={cx(
                          "tnum font-mono text-[13px]",
                          csvBad ? "text-alert" : "text-text-muted",
                        )}
                      >
                        오류 {csvBad}
                      </span>
                    )}
                    <button
                      type="button"
                      aria-label="CSV 빼기"
                      title="빼기"
                      onClick={() => setCsv(null)}
                      className="inline-flex size-7 items-center justify-center rounded-md text-text-muted hover:bg-panel hover:text-text"
                    >
                      <X size={14} aria-hidden />
                    </button>
                  </div>
                  {csv.xlsx && (
                    <p className="px-4 py-4 text-[14px] text-text-muted">
                      엑셀 파일은 회차를 만들 때 올라가고, 형식이 틀린 행은
                      대상자 탭에서 알려 드립니다.
                    </p>
                  )}
                  <ul className="max-h-[200px] divide-y divide-line overflow-auto">
                    {csv.rows.map((r) => (
                      <li
                        key={r.line}
                        className={cx(
                          "grid grid-cols-[48px_120px_minmax(0,1fr)] items-center gap-3 px-4 py-2 text-[14px]",
                          r.error && "bg-alert/5",
                        )}
                      >
                        <span className="tnum font-mono text-[12px] text-text-muted">
                          {r.line}행
                        </span>
                        <span className="truncate text-text">
                          {r.name || "—"}
                        </span>
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate font-mono text-[13px] text-text-muted">
                            {r.email || "—"}
                          </span>
                          {r.error && (
                            <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-[12px] font-semibold text-alert">
                              <CircleAlert size={12} aria-hidden /> {r.error}
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                    {csv.rows.length === 0 && !csv.xlsx && (
                      <li className="px-4 py-6 text-center text-[14px] text-text-muted">
                        대상자 행이 없습니다.
                      </li>
                    )}
                  </ul>
                </div>
              )}
            </Section>

            <Section n={5} title="감독">
              <label className="flex cursor-pointer items-start gap-3">
                <button
                  type="button"
                  role="switch"
                  aria-checked={proctoring}
                  aria-label="감독 사용"
                  onClick={() => setProctoring((v) => !v)}
                  className={cx(
                    "relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors",
                    proctoring ? "bg-brand" : "bg-line-strong",
                  )}
                >
                  <span
                    className={cx(
                      "absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-sm transition-transform duration-150",
                      proctoring ? "translate-x-5" : "translate-x-0",
                    )}
                  />
                </button>
                <span>
                  <span className="flex items-center gap-1.5 text-[15px] font-semibold text-text">
                    <Camera size={16} aria-hidden /> 카메라와 브라우저 이탈 감지
                  </span>
                  <span className="mt-1 block text-[13px] leading-5 text-text-muted">
                    영상은 저장하지 않고, 의심되는 순간의 사진 1장만 남깁니다.
                    응시자는 시작 전에 동의합니다.
                  </span>
                </span>
              </label>
              {proctoring && (
                <label className="mt-4 flex cursor-pointer items-start gap-2 text-[14px] text-text">
                  <input
                    type="checkbox"
                    checked={serverVision}
                    onChange={(e) => setServerVision(e.target.checked)}
                    className="mt-0.5 size-4 accent-[var(--color-brand)]"
                  />
                  <span>
                    <span className="font-semibold">서버 추론 감독</span>
                    <span className="mt-0.5 block text-[13px] leading-5 text-text-muted">
                      웹캠·휴대폰 사진을 추론 서버로 보내 분석합니다.
                    </span>
                  </span>
                </label>
              )}
              {proctoring && serverVision && (
                <div className="mt-3 flex flex-col gap-2">
                  <div data-testid="server-vision-notice" className="flex items-start gap-2.5 rounded-lg border border-brand/30 bg-brand-dim px-3.5 py-3">
                    <Info size={16} className="mt-0.5 shrink-0 text-brand" aria-hidden />
                    <p className="break-keep text-[14px] leading-6 text-text">{SERVER_VISION_NOTICE}</p>
                  </div>
                  {isTightForServerStart(startAt.getTime(), nowMs) && (
                    <p role="alert" className="break-keep text-[14px] leading-6 font-semibold text-alert">
                      {SERVER_VISION_TIGHT_WARNING}
                    </p>
                  )}
                </div>
              )}
            </Section>

            <Section n={6} title="채점 방식">
              <ScoringModePicker value={scoringMode} onChange={setScoringMode} />
              <p className="mt-3 text-[13px] leading-5 text-text-muted">
                시작 전까지 회차 상세에서 바꿀 수 있습니다.
              </p>
              <div className="mt-5 border-t border-line pt-4">
                <CandidateSummaryToggle checked={candidateSummaryVisible} onChange={setCandidateSummaryVisible} />
              </div>
            </Section>

            <p className="text-[14px] leading-6 text-text-muted">
              실전 시험은 메일로 받은 입장 링크로만 입장할 수 있습니다. 시작
              전까지는 시간, 과제, 대상자를 고치거나 회차를 취소할 수 있습니다.
            </p>

            {saveError && (
              <ErrorState
                compact
                message={`회차를 만들지 못했습니다: ${saveError}`}
              />
            )}
            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-6">
              {tried && Object.values(errors).some(Boolean) && (
                <span className="mr-auto text-[14px] font-medium text-alert">
                  빈 칸을 채워 주세요
                </span>
              )}
              <Button variant="ghost" onClick={() => nav("/console/sessions")}>
                취소
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={saving}
              >
                {saving && (
                  <Loader2 size={16} className="animate-spin" aria-hidden />
                )}{" "}
                회차 만들기
              </Button>
            </div>
          </form>
          <aside className="lg:sticky lg:top-6">
            <StageSection aria-label="회차 요약" className="p-6">
              <div className="flex flex-col gap-5">
                <div>
                  <p className="label text-stage-brand">PREVIEW</p>
                  <p className="mt-1 text-[14px] font-semibold text-stage-muted">
                    이런 회차를 만들어요
                  </p>
                </div>
                <div>
                  <p className="text-[13px] text-stage-muted">
                    {Number(company) > 0
                      ? companyLabel(companyList.data?.find((c) => c.id === Number(company))?.name)
                      : companyLabel(user?.companyName)}
                  </p>
                  <p
                    className={cx(
                      "text-[22px] leading-8 font-bold",
                      title.trim() ? "text-stage-text" : "text-stage-faint",
                    )}
                  >
                    {title.trim() || "회차 이름"}
                  </p>
                </div>
                <div className="glass-stage rounded-2xl border border-stage-line px-4 py-3">
                  <p className="label text-stage-muted">
                    TASKS {chosen.length > 0 && `│ ${chosen.length}`}
                  </p>
                  {chosen.length === 0 ? (
                    <p className="mt-0.5 text-[15px] font-semibold text-stage-faint">
                      과제를 고르세요
                    </p>
                  ) : (
                    <ol className="mt-1 flex flex-col gap-1">
                      {chosen.map((t, i) => (
                        <li
                          key={t.id}
                          className="flex items-center gap-2 text-[14px] font-semibold text-stage-text"
                        >
                          <span className="tnum font-mono text-[12px] text-stage-brand">
                            {i + 1}
                          </span>
                          <span className="truncate">{t.title}</span>
                          <span className="tnum ml-auto font-mono text-[12px] font-normal text-stage-muted">
                            {t.minutes}분
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
                <div className="glass-stage flex items-center gap-3 rounded-2xl border border-stage-line px-4 py-3">
                  <Users size={18} className="text-stage-brand" aria-hidden />
                  <span className="text-[14px] text-stage-text">대상자</span>
                  <span className="tnum ml-auto font-mono text-[20px] font-semibold text-stage-text">
                    {csvOk}
                  </span>
                  <span className="text-[13px] text-stage-muted">명</span>
                </div>
                <div>
                  <p className="label text-stage-muted">WHEN</p>
                  <p className="tnum font-mono text-[30px] leading-9 font-semibold text-stage-text">
                    {start} – {endStr}
                  </p>
                  <p className="tnum font-mono text-[13px] text-stage-muted">
                    {date} │{" "}
                    {spanMin > 0 ? `${spanMin}분` : "시간을 확인하세요"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={cx(
                      "inline-flex h-8 items-center gap-2 rounded-full px-3 text-[13px] font-semibold",
                      proctoring
                        ? "bg-stage-signal/15 text-stage-signal"
                        : "bg-stage-raised text-stage-muted",
                    )}
                  >
                    <Camera size={14} aria-hidden /> 감독{" "}
                    {proctoring ? "사용" : "안 함"}
                  </span>
                </div>
                <p className="flex items-start gap-2 border-t border-stage-line pt-4 text-[13px] leading-5 text-stage-muted">
                  <CalendarClock
                    size={16}
                    className="mt-0.5 shrink-0"
                    aria-hidden
                  />{" "}
                  시작 24시간 전에 대상자에게 알림 메일이 한 번 더 나갑니다.
                </p>
              </div>
            </StageSection>
          </aside>
        </div>
      </div>
    </>
  );
}

function Section({
  n,
  title,
  error,
  children,
}: {
  n: number;
  title: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="flex items-center gap-2 text-[16px] font-bold text-text">
        {n > 0 && (
          <span
            className="tnum inline-flex size-6 items-center justify-center rounded-full bg-panel-raised font-mono text-[12px] text-text-muted"
            aria-hidden
          >
            {n}
          </span>
        )}
        {title}
      </h2>
      {children}
      {error && (
        <p
          role="alert"
          className="flex items-center gap-1.5 text-[13px] font-medium text-alert"
        >
          <CircleAlert size={14} aria-hidden /> {error}
        </p>
      )}
    </section>
  );
}
