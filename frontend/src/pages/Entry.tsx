import { useQuery } from '@tanstack/react-query'
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Bot,
  Building2,
  CalendarClock,
  Check,
  ChevronDown,
  Eye,
  FileText,
  Hourglass,
  ListChecks,
  Loader2,
  Lock,
  Mail,
  MailCheck,
  ScanFace,
  ShieldCheck,
  Timer,
  Video,
  type LucideIcon,
} from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { CheckMark } from '../components/CheckMark'
import { cx } from '../components/cx'
import { Button, Logo } from '../components/ui'
import { Aurora, Glass, GlowBorder, GradientText, Magnetic, RevealGroup, RevealItem, StageSection } from '../components/fx'
import { duration, easing, scale, springs } from '../lib/motion'
import { enterFullscreen, useFullscreen } from '../lib/fullscreen'
import { proctorApi, type EntryInfo } from '../proctor/api/proctorApi.ts'
import { liveEntryGateQuery } from '../data/liveEntry.ts'
import { camHub, channelUp } from '../proctor/camHub.ts'
import { CHANNEL_LABEL, allUp, missingChannels } from '../proctor/core/connectionPolicy.ts'
import { ScreenShareCard } from '../proctor/react/ScreenShareCard.tsx'
import { saveLiveExam } from '../proctor/liveExam.ts'
import { clearEntryInvite, entryUrlWithoutInvite, resolveEntryInvite } from '../proctor/entryInvite.ts'
import { CAMERA_CONSENT_TITLE, cameraConsent, consentVersionFor } from '../proctor/consentText.ts'
import { checksSkipped } from '../proctor/testSkip.ts'
import {
  PHONE_CAM_ENABLED,
  SCREEN_SHARE_ENABLED,
  SERVER_VISION_ENABLED,
  serverVisionActive,
  serverVisionWaiting,
} from '../proctor/features.ts'
import { useCamHub } from '../proctor/react/useCamHub.ts'
import { useEnvProgressUpload } from '../proctor/react/useEnvProgressUpload.ts'
import NoticeBanner from '../proctor/react/NoticeBanner.tsx'
import type { EnvCheckResult } from '../proctor/react/EnvCheckPanel.tsx'

// 환경 점검은 분석 모델이 무거워 실전 입장 링크로 들어왔을 때만 불러온다
const EnvCheckPanel = lazy(() => import('../proctor/react/EnvCheckPanel.tsx'))
const EnvAside = lazy(() => import('../proctor/react/EnvCheckPanel.tsx').then((m) => ({ default: m.EnvAside })))

const ENV_STEP_LABEL = '환경 점검'
const ENV_STEP_INDEX = 2
const STEPS: { label: string; icon: LucideIcon }[] = [
  { label: '시험 정보', icon: FileText },
  { label: '응시자 정보와 동의', icon: ShieldCheck },
  { label: ENV_STEP_LABEL, icon: ScanFace },
  { label: '대기실', icon: Hourglass },
]
type ExamView = {
  company: string
  title: string
  start: string
  duration: string
  tasks: string
  proctor: string
  /** 위쪽 단계 표시에 나오는 전체 단계 수: 카메라 감독이 없으면 환경 점검 단계가 빠져 3 */
  totalSteps: number
  applicant: { name: string; email: string }
}

const pad = (n: number) => String(n).padStart(2, '0')
/** 응시자 PC 의 현지 시각으로 "2026.12.01 15:00" */
function fmtStart(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function toView(info: EntryInfo): ExamView {
  const minutes = Math.round((Date.parse(info.endsAt) - Date.parse(info.startsAt)) / 60000)
  const n = info.taskIds.length
  return {
    company: info.companyName ?? '',
    title: info.sessionTitle,
    start: fmtStart(info.startsAt),
    duration: `${minutes}분`,
    tasks: `과제 ${n}개${n > 1 ? ' (자유롭게 오가며 풀기)' : ''} + 과제마다 후속 질문`,
    proctor: info.proctoring && serverVisionActive(info) ? '카메라(노트북·휴대폰), 브라우저 이탈 감지' : '브라우저 이탈 감지',
    totalSteps: serverVisionActive(info) ? STEPS.length : STEPS.length - 1,
    applicant: { name: info.name ?? '', email: info.email ?? '' },
  }
}

/** skipEnv: 서버 추론을 끈 회차는 카메라를 쓰지 않으므로 환경 점검 단계가 없다 */
function Journey({ current: rawCurrent, stage, skipEnv }: { current: number; stage?: boolean; skipEnv?: boolean }) {
  const steps = skipEnv ? STEPS.filter((s) => s.label !== ENV_STEP_LABEL) : STEPS
  const current = skipEnv && rawCurrent >= ENV_STEP_INDEX ? rawCurrent - 1 : rawCurrent
  return (
    <nav aria-label="입장 단계" className="relative z-10 flex justify-center px-8 pt-[clamp(12px,3.5vh,36px)] pb-1">
      <ol className="grid w-full max-w-[880px]" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((s, i) => {
          const done = i < current
          const active = i === current
          return (
            <li key={s.label} className="relative flex flex-col items-center gap-3" aria-current={active ? 'step' : undefined}>
              {i > 0 && (
                <span
                  aria-hidden
                  className={cx(
                    'absolute top-[21px] right-[calc(50%+32px)] left-[calc(-50%+32px)] h-[3px] overflow-hidden rounded-full',
                    stage ? 'bg-stage-line' : 'bg-line',
                  )}
                >
                  <motion.span
                    className="bg-brand-gradient block h-full origin-left"
                    initial={false}
                    animate={{ scaleX: i <= current ? 1 : 0 }}
                    transition={{ duration: duration.slow, ease: easing.expo }}
                  />
                </span>
              )}
              <span className="relative">
                {active && (
                  <span
                    aria-hidden
                    className={cx('rec-pulse absolute -inset-2 rounded-full border-2', stage ? 'border-stage-brand/40' : 'border-brand/35')}
                  />
                )}
                <motion.span
                  animate={{ scale: active ? 1.08 : 1 }}
                  transition={springs.snappy}
                  className={cx(
                    'relative flex size-11 items-center justify-center rounded-full',
                    done && 'bg-brand-gradient text-on-accent shadow-md',
                    active &&
                      (stage
                        ? 'glow-stage bg-stage-panel text-stage-brand [--glow:var(--color-stage-brand)]'
                        : 'glow bg-panel text-brand [--glow:var(--color-brand)]'),
                    !done &&
                      !active &&
                      (stage
                        ? 'border border-stage-line bg-stage-panel text-stage-faint'
                        : 'border border-line-strong bg-panel text-text-faint'),
                  )}
                >
                  {done ? <Check size={20} strokeWidth={2.5} aria-hidden /> : <s.icon size={20} strokeWidth={1.9} aria-hidden />}
                </motion.span>
              </span>
              <span className="flex flex-col items-center gap-0.5 text-center">
                <span
                  className={cx(
                    'font-mono text-[11px] font-semibold tracking-[0.08em]',
                    active ? (stage ? 'text-stage-brand' : 'text-brand') : stage ? 'text-stage-faint' : 'text-text-faint',
                  )}
                >
                  STEP {String(i + 1).padStart(2, '0')}
                </span>
                <span
                  className={cx(
                    'text-[14px] leading-5 font-semibold whitespace-nowrap',
                    active || done ? (stage ? 'text-stage-text' : 'text-text') : stage ? 'text-stage-muted' : 'text-text-muted',
                  )}
                >
                  {s.label}
                </span>
              </span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function StepCard({
  no,
  total,
  title,
  aside,
  children,
  footer,
}: {
  no: number
  total: number
  title: string
  aside: ReactNode
  children: ReactNode
  footer: ReactNode
}) {
  return (
    <Glass className="grid w-[1040px] max-w-full overflow-hidden rounded-2xl bg-white/85! shadow-lg! lg:grid-cols-[340px_minmax(0,1fr)]">
      <StageSection className="m-3 p-6" aria-label={`${title} 요약`}>
        <div className="flex h-full flex-col">{aside}</div>
      </StageSection>
      <div className="flex min-w-0 flex-col">
        <div className="flex items-end gap-5 px-9 pt-9">
          <span className="font-mono text-[56px] leading-[52px] font-semibold tracking-[-0.04em]">
            <GradientText>{String(no).padStart(2, '0')}</GradientText>
          </span>
          <div className="pb-1">
            <p className="label">
              STEP {String(no).padStart(2, '0')} / {String(total).padStart(2, '0')}
            </p>
            <h1 className="text-[28px] leading-9 font-bold tracking-[-0.02em] text-text">{title}</h1>
          </div>
        </div>
        <div className="flex-1 px-9 pt-7 pb-8">{children}</div>
        <footer className="flex items-center gap-2 border-t border-line/70 bg-panel/60 px-9 py-5">{footer}</footer>
      </div>
    </Glass>
  )
}

function LinkChip({ text = '입장 링크 확인됨' }: { text?: string }) {
  return (
    <span className="glass-stage inline-flex h-8 w-fit items-center gap-2 rounded-full px-3 text-[13px] font-semibold text-stage-signal">
      <MailCheck size={15} aria-hidden /> {text}
    </span>
  )
}

function NoLink() {
  return (
    <Glass className="w-[640px] rounded-2xl bg-white/85! p-12 text-center shadow-lg!">
      <GlowBorder className="mx-auto w-fit rounded-3xl">
        <span className="bg-brand-gradient flex size-24 items-center justify-center rounded-3xl text-on-accent shadow-[0_16px_40px_-10px_rgb(108_71_255/0.6)]">
          <Mail size={44} strokeWidth={1.5} aria-hidden />
        </span>
      </GlowBorder>
      <h1 className="mt-8 text-[30px] leading-10 font-bold tracking-[-0.02em] text-text">
        메일의 <GradientText>입장 링크</GradientText>로 들어와 주세요
      </h1>
      <p className="mt-4 text-[16px] leading-7 text-text-muted">
        실전 시험은 응시자마다 따로 보내 드린 입장 링크로만 입장할 수 있습니다.
        <br />
        시험 안내 메일의 <span className="font-semibold text-text">시험 입장하기</span> 버튼을 눌러 주세요. 시작 30분 전부터 입장할 수
        있습니다.
      </p>
      <p className="mt-3 text-[14px] text-text-muted">
        메일을 받지 못했다면 시험을 안내한 기업 담당자에게 문의하세요.{' '}
        <Link to="/help" className="font-medium text-text underline">
          도움말 보기
        </Link>
      </p>
    </Glass>
  )
}

function EntryPass({ view }: { view: ExamView }) {
  return (
    <>
      <LinkChip />
      <p className="label mt-6 text-stage-brand">ENTRY PASS</p>
      <p className="mt-2 text-[14px] font-semibold text-stage-muted">{view.company}</p>
      <p className="mt-1 text-[20px] leading-7 font-bold tracking-[-0.01em] text-stage-text">{view.title}</p>
      <div aria-hidden className="relative -mx-6 my-6 border-t-2 border-dashed border-stage-line-strong">
        <span className="absolute -top-3 -left-3 size-6 rounded-full bg-white/90" />
        <span className="absolute -top-3 -right-3 size-6 rounded-full bg-white/90" />
      </div>
      <p className="label text-stage-faint">STARTS AT</p>
      <p className="tnum mt-1 font-mono text-[40px] leading-[44px] font-bold tracking-[-0.03em]">
        <GradientText>{view.start.slice(11)}</GradientText>
      </p>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-4">
        <div>
          <p className="label text-stage-faint">DATE</p>
          <p className="tnum mt-1 font-mono text-[14px] font-semibold whitespace-nowrap text-stage-text">{view.start.slice(0, 10)}</p>
        </div>
        <div>
          <p className="label text-stage-faint">DURATION</p>
          <p className="tnum mt-1 font-mono text-[14px] font-semibold text-stage-text">{view.duration}</p>
        </div>
      </div>
      <p className="mt-4 text-[13px] text-stage-muted">
        {view.applicant.name} │ <span className="font-mono">{view.applicant.email}</span>
      </p>
      <div aria-hidden className="mt-auto flex h-14 items-stretch justify-between gap-[3px] pt-6 opacity-70">
        {view.start
          .replace(/\D/g, '')
          .split('')
          .concat('31725846'.split(''))
          .flatMap((d, i) => [Number(d) % 3 === 0 ? 4 : 2, (Number(d) + i) % 2 ? 1 : 3])
          .map((w, i) => (
            <span key={i} className={cx('h-full rounded-[1px]', i % 2 ? 'bg-transparent' : 'bg-stage-text')} style={{ width: w }} />
          ))}
      </div>
    </>
  )
}

function InfoStep({ view, onNext }: { view: ExamView; onNext: () => void }) {
  const rows: [string, string, LucideIcon, boolean?][] = [
    ['COMPANY', view.company, Building2],
    ['EXAM', view.title, FileText],
    ['START', view.start, CalendarClock, true],
    ['DURATION', view.duration, Timer, true],
    ['TASKS', view.tasks, ListChecks],
    ['PROCTORING', view.proctor, Eye],
  ]
  return (
    <StepCard
      no={1}
      total={view.totalSteps}
      title="시험 정보를 확인하세요"
      aside={<EntryPass view={view} />}
      footer={
        <Magnetic className="ml-auto">
          <Button variant="primary" size="lg" onClick={onNext}>
            맞습니다
          </Button>
        </Magnetic>
      }
    >
      <p className="text-[15px] text-text-muted">입장 링크가 확인되었습니다. 아래 시험이 맞는지 확인하세요.</p>
      <p className="mt-2 rounded-lg border border-caution/40 bg-caution/10 px-3 py-2 text-[14px] leading-6 break-keep text-text">
        시험 중 창이 닫히거나 연결이 끊겨도 5분 안에는 같은 링크로 다시 들어올 수 있습니다. 5분이 지나면 링크가 만료되어 입장할 수 없고,
        끊긴 기록은 감독 기록에 남습니다. 시작하기 전에 네트워크와 기기를 확인해 주세요.
      </p>
      <p className="mt-2 rounded-lg border border-line bg-panel-raised px-3 py-2 text-[14px] leading-6 break-keep text-text">
        시험 종료 시각은 모든 응시자가 같습니다. 늦게 시작하면 그만큼 시험 시간이 줄어드니, 시작 시각에 맞춰 입장해 주세요.
      </p>
      <RevealGroup as="div" className="mt-4 grid grid-cols-2 gap-3">
        {rows.map(([k, v, Icon, mono]) => (
          <RevealItem key={k} className="flex items-start gap-3 rounded-xl border border-line bg-panel px-4 py-3 shadow-sm">
            <span aria-hidden className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-dim text-brand">
              <Icon size={18} strokeWidth={1.9} />
            </span>
            <span className="min-w-0">
              <span className="label block">{k}</span>
              <span className={cx('mt-0.5 block text-[15px] leading-6 font-semibold text-text', mono && 'tnum font-mono')}>{v}</span>
            </span>
          </RevealItem>
        ))}
      </RevealGroup>
      <p className="mt-5 text-[14px] text-text-muted">
        이 시험은 <span className="font-semibold text-text">복기를 제공하지 않습니다.</span> 제출 후에는 답안을 수정할 수 없습니다.
      </p>
    </StepCard>
  )
}

// AI 대화 동의 문구. 국외 이전 고지(개인정보 보호법 제28조의8) 항목은 백엔드 호출 코드 기준이다:
// 채팅 OpenAI(실패 시 Anthropic 대체), 채점 OpenAI + Anthropic, 비개발 과제 자료 검색 임베딩 OpenAI.
const AI_CONSENT_BODY = [
  '1. 목적. 내장 AI와의 대화 전체를 AI 활용 역량 평가의 근거로 사용합니다.',
  '2. 국외 이전. AI 답변 생성과 채점을 위해 아래 정보가 미국 업체인 OpenAI와 Anthropic의 서버로 전송됩니다. AI 답변은 OpenAI가 맡고, 장애 시 Anthropic이 대신하며, 채점은 두 업체가 함께 합니다. 비개발 과제는 제출한 글의 일부도 자료 검색을 위해 OpenAI로 전송됩니다.',
  '3. 전송 항목. AI에게 보낸 질문과 AI의 답, 대화에 붙인 파일 내용, 제출한 코드와 답안, 후속 질문 답변, 저장·빌드·테스트 실행 기록, 채점 결과.',
  '4. 시기와 방법. 시험 중 AI에게 질문할 때와 제출 뒤 채점할 때, 인터넷 망으로 전송됩니다.',
  '5. 보유 기간. 이 서비스는 회차 종료 1년 뒤 익명화합니다. 이전받는 업체의 보관 기간은 각 업체의 API 정책을 따릅니다.',
  '6. 거부 권리. 동의를 거부할 수 있으나, 필수 동의이므로 거부하면 응시할 수 없습니다.',
].join('\n')

const CONSENTS: { title: string; body: string; icon: LucideIcon }[] = [
  {
    title: '[필수] 개인정보 수집 및 이용 동의',
    body: '이름과 이메일을 응시자 확인과 결과 전달 목적으로 수집하며, 시험 종료 후 1년간 보관합니다.',
    icon: Lock,
  },
  { title: CAMERA_CONSENT_TITLE, body: '', icon: Video }, // 본문은 consentText.ts (cameraConsent) 에서 회차별로 채운다
  { title: '[필수] AI 대화 기록 평가 활용 동의', body: AI_CONSENT_BODY, icon: Bot },
]

function ConsentRing({ n, total }: { n: number; total: number }) {
  const R = 46
  const C = 2 * Math.PI * R
  return (
    <div className="relative size-[120px] shrink-0">
      <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden>
        <defs>
          <linearGradient id="consent-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style={{ stopColor: 'var(--color-stage-brand)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--color-stage-blue)' }} />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r={R} fill="none" stroke="var(--color-stage-line)" strokeWidth="8" />
        <motion.circle
          cx="60"
          cy="60"
          r={R}
          fill="none"
          stroke="url(#consent-ring)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={C}
          initial={false}
          animate={{ strokeDashoffset: C * (1 - n / total) }}
          transition={{ duration: duration.slow, ease: easing.expo }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="tnum font-mono text-[30px] leading-8 font-bold text-stage-text">
          {n}
          <span className="text-[16px] text-stage-faint">/{total}</span>
        </span>
        <span className="text-[12px] font-semibold text-stage-muted">동의</span>
      </div>
    </div>
  )
}

function ApplicantCard({ view, agreed }: { view: ExamView; agreed: number }) {
  return (
    <>
      <LinkChip />
      <div className="mt-6 flex items-center gap-4">
        <span
          aria-hidden
          className="bg-brand-gradient inline-flex size-16 items-center justify-center rounded-2xl text-[28px] font-bold text-on-accent shadow-md"
        >
          {view.applicant.name.slice(1, 2)}
        </span>
        <div className="min-w-0">
          <p className="label text-stage-brand">APPLICANT</p>
          <p className="text-[22px] leading-8 font-bold text-stage-text">{view.applicant.name}</p>
        </div>
      </div>
      <dl className="mt-5 flex flex-col gap-3">
        <div>
          <dt className="label text-stage-faint">EMAIL</dt>
          <dd className="mt-0.5 truncate font-mono text-[14px] text-stage-text">{view.applicant.email}</dd>
        </div>
      </dl>
      <p className="mt-3 text-[12px] leading-5 text-stage-muted">
        입장 링크로 확인된 정보입니다. 수정이 필요하면 기업 담당자에게 문의하세요.
      </p>
      <div className="mt-auto flex items-center gap-4 pt-6">
        <ConsentRing n={agreed} total={CONSENTS.length} />
        <p className="text-[13px] leading-5 break-keep text-stage-muted">
          필수 동의 {CONSENTS.length}개에 모두 동의해야 다음 단계로 갈 수 있습니다.
        </p>
      </div>
    </>
  )
}

function ConsentStep({
  view,
  busy,
  error,
  onNext,
  onBack,
}: {
  view: ExamView
  busy?: boolean
  error?: string | null
  onNext: () => void
  onBack: () => void
}) {
  const serverMode = useCamHub().serverMode
  const consents = CONSENTS.map((c) =>
    c.title === CAMERA_CONSENT_TITLE ? { ...c, title: cameraConsent(serverMode).title, body: cameraConsent(serverMode).body } : c,
  )
  const [checked, setChecked] = useState([false, false, false])
  const [open, setOpen] = useState<number | null>(null)
  const all = checked.every(Boolean)
  const agreed = checked.filter(Boolean).length
  return (
    <StepCard
      no={2}
      total={view.totalSteps}
      title="응시자 정보와 동의"
      aside={<ApplicantCard view={view} agreed={agreed} />}
      footer={
        <>
          <Button variant="ghost" onClick={onBack}>
            <ArrowLeft size={18} aria-hidden /> 이전
          </Button>
          <span className="ml-auto text-[14px] text-text-muted">
            <span className="tnum font-mono font-semibold text-text">{agreed}</span> / 3 동의
          </span>
          <Button variant="primary" size="lg" disabled={!all || busy} onClick={onNext}>
            {busy && <Loader2 size={18} className="animate-spin" aria-hidden />} 다음
          </Button>
        </>
      }
    >
      {error && (
        <p role="alert" className="mb-3 rounded-lg border border-alert/40 bg-alert/10 px-3 py-2 text-[14px] text-alert">
          {error}
        </p>
      )}
      <label
        className={cx(
          'flex h-16 cursor-pointer items-center gap-3 rounded-xl border-2 px-5 transition-colors duration-150',
          all ? 'border-brand bg-brand-dim' : 'border-line bg-panel hover:border-line-strong',
        )}
      >
        <input type="checkbox" checked={all} onChange={(e) => setChecked(checked.map(() => e.target.checked))} className="sr-only" />
        <CheckMark on={all} />
        <span className="text-[17px] font-bold text-text">전체 동의</span>
        <span className="ml-auto text-[13px] text-text-muted">아래 필수 항목 3개에 한 번에 동의합니다</span>
      </label>
      <ul className="mt-3 flex flex-col gap-2">
        {consents.map((c, i) => (
          <li
            key={c.title}
            className={cx('rounded-xl border bg-panel transition-colors duration-150', checked[i] ? 'border-brand/50' : 'border-line')}
          >
            <div className="flex h-14 items-center gap-3 px-4">
              <label htmlFor={`consent-${i}`} className="flex flex-1 cursor-pointer items-center gap-3 text-[15px]">
                <input
                  id={`consent-${i}`}
                  type="checkbox"
                  checked={checked[i]}
                  onChange={(e) => setChecked(checked.map((v, j) => (j === i ? e.target.checked : v)))}
                  className="sr-only"
                />
                <CheckMark on={checked[i]} />
                <span
                  aria-hidden
                  className={cx(
                    'inline-flex size-8 items-center justify-center rounded-lg transition-colors duration-150',
                    checked[i] ? 'bg-brand-dim text-brand' : 'bg-panel-raised text-text-muted',
                  )}
                >
                  <c.icon size={16} strokeWidth={1.9} />
                </span>
                {c.title}
              </label>
              <button
                type="button"
                aria-expanded={open === i}
                aria-label={`${c.title} 내용 보기`}
                onClick={() => setOpen(open === i ? null : i)}
                className="inline-flex size-8 items-center justify-center rounded-md text-text-muted hover:bg-panel-raised hover:text-text"
              >
                <ChevronDown size={18} className={cx('transition-transform duration-[180ms]', open === i && 'rotate-180')} aria-hidden />
              </button>
            </div>
            {open === i && <p className="fade-in px-[92px] pb-3 text-[14px] leading-5 whitespace-pre-line text-text-muted">{c.body}</p>}
          </li>
        ))}
      </ul>
    </StepCard>
  )
}

function LiveEnvStep({
  invite,
  serverVision,
  onNext,
  onBack,
}: {
  invite: string
  serverVision: boolean
  onNext: () => void
  onBack: () => void
}) {
  const [saving, setSaving] = useState(false)
  const uploadProgress = useEnvProgressUpload(invite)
  const [error, setError] = useState<string | null>(null)
  const save = async (r: EnvCheckResult) => {
    // 버튼을 누른 직후여야 전체 화면이 허용된다 (대기실 → 시험 화면까지 이어진다)
    enterFullscreen()
    // 웹캠이 연결돼야 다음으로 간다 (휴대폰 캠·화면 공유는 꺼져 있어 요구하지 않는다) (테스트용 "점검 건너뛰기"를 고른 응시는 예외)
    const missing = checksSkipped() ? [] : missingChannels(channelUp(camHub.getState()))
    if (missing.length) {
      setError(`${missing.map((c) => CHANNEL_LABEL[c]).join(', ')} 연결이 필요합니다. 연결한 뒤 다시 눌러 주세요.`)
      return
    }
    setSaving(true)
    setError(null)
    try {
      // 점검 결과(휴대폰 결과·검토 필요 표시 포함)를 동의와 함께 저장한다. 사진은 저장하지 않는다
      // 동의 문구 버전은 회차 정보(서버 추론 여부)로 정한다. 허브 상태는 새로 고침 등으로 아직 서버 모드가 아닐 수 있다
      await proctorApi.consent(invite, r, cameraConsent(serverVision).version)
      if (serverVision) camHub.connect(invite, { serverVision: true }) // v3 동의가 저장됐으니 서버 모드 연결이 아직 없으면 연다 (이미 있으면 그대로)
      onNext()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }
  const loading = <p className="text-[14px] text-stage-muted">점검 화면을 불러오는 중입니다</p>
  return (
    <StepCard
      no={3}
      total={STEPS.length}
      title="응시 환경을 점검합니다"
      aside={
        <>
          <p className="label mb-3 text-stage-brand">CAMERA</p>
          <Suspense fallback={loading}>
            <EnvAside />
          </Suspense>
          {SCREEN_SHARE_ENABLED && (
            <div className="mt-3">
              <ScreenShareCard />
            </div>
          )}
        </>
      }
      footer={
        <>
          <Button variant="ghost" onClick={onBack}>
            <ArrowLeft size={18} aria-hidden /> 이전
          </Button>
          <span className="ml-auto text-[14px] text-text-muted">
            {saving
              ? '점검 결과를 저장하는 중'
              : '응시 환경은 AI 모델이 판단하므로 오류가 표시될 수 있습니다. 환경이 올바르게 갖춰졌다면 "점검 결과 저장"을 눌러 대기실로 입장하고 시험에 응시해 주세요.'}
          </span>
        </>
      }
    >
      {error && (
        <p role="alert" className="mb-3 rounded-lg border border-alert/40 bg-alert/10 px-3 py-2 text-[14px] text-alert">
          {error}
        </p>
      )}
      <Suspense fallback={loading}>
        <EnvCheckPanel withAside={false} onPassed={(r) => void save(r)} onProgress={uploadProgress} />
      </Suspense>
    </StepCard>
  )
}

const START_RETRY_MS = 1000
const TIP_INTERVAL_MS = 5000
type WaitTip = { text: string; proctoringOnly?: boolean; cameraOnly?: boolean }
const WAIT_TIPS: WaitTip[] = [
  { text: '시험이 시작되면 응시 화면으로 자동 이동합니다. 이 화면을 닫지 마세요.' },
  {
    text: '시험 중 창이 닫히거나 연결이 끊겨도 5분 안에는 같은 링크로 다시 들어올 수 있습니다. 5분이 지나면 링크가 만료되고, 끊긴 기록은 감독 기록에 남습니다.',
  },
  { text: '시험 중에는 전체 화면을 유지해 주세요.', proctoringOnly: true },
  { text: '다른 탭이나 창으로 이동하거나 창 전환 키(Alt+Tab, Win 키)를 누르면 이탈로 기록됩니다.', proctoringOnly: true },
  { text: '외부 AI와 검색은 쓸 수 없고, 시험 화면의 내장 AI만 쓸 수 있습니다.' },
  { text: '카메라에 얼굴이 계속 보이도록 유지하세요.', proctoringOnly: true, cameraOnly: true },
  {
    text: '카메라 감독 패널은 접힌 채로 시작해요. 접힌 패널의 숫자가 늘어나면 패널을 펼쳐 경고 내용을 확인하고, 기준 자세로 고쳐 앉아 주세요.',
    proctoringOnly: true,
    cameraOnly: true,
  },
  { text: '외부에서 복사한 내용을 붙여 넣으면 기록됩니다.', proctoringOnly: true },
  { text: '종료 시각이 되면 작업한 내용이 자동으로 제출됩니다.' },
  { text: '제출하면 파일과 AI 대화가 잠기고, 이어서 후속 질문 3개에 답합니다.' },
  { text: '시험 화면에 들어가면 각 영역을 설명하는 안내가 나옵니다. 위쪽 도움말(?) 버튼으로 다시 볼 수 있습니다.' },
]

/** 대기실 안내 문구: 일정 간격으로 하나씩 바꿔 보여 준다 */
function RotatingTips({ proctoring, camera }: { proctoring: boolean; camera: boolean }) {
  const reduce = useReducedMotion()
  const tips = WAIT_TIPS.filter((t) => (proctoring || !t.proctoringOnly) && (camera || !t.cameraOnly))
  const [index, setIndex] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setIndex((i) => (i + 1) % tips.length), TIP_INTERVAL_MS)
    return () => window.clearInterval(id)
  }, [tips.length])
  const tip = tips[index % tips.length]
  return (
    <div
      className="glass-stage mt-[clamp(12px,3vh,40px)] flex min-h-[84px] w-[880px] items-center gap-5 rounded-xl px-6 py-4"
      role="status"
      aria-live="off"
    >
      <span className="tnum shrink-0 font-mono text-[13px] font-semibold text-stage-brand">
        TIP {String(index + 1).padStart(2, '0')} / {String(tips.length).padStart(2, '0')}
      </span>
      <div className="relative min-h-[28px] flex-1 overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={index}
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10 }}
            transition={{ duration: duration.normal, ease: easing.standard }}
            className="text-[16px] leading-7 break-keep text-stage-text"
          >
            {tip.text}
          </motion.p>
        </AnimatePresence>
      </div>
      <div className="flex shrink-0 gap-1.5" aria-hidden>
        {tips.map((t, i) => (
          <i key={t.text} className={cx('size-1.5 rounded-full transition-colors', i === index ? 'bg-stage-brand' : 'bg-stage-line')} />
        ))}
      </div>
    </div>
  )
}

function StageChip({ children }: { children: ReactNode }) {
  return (
    <span className="glass-stage inline-flex h-8 items-center gap-2 rounded-full px-3 text-[13px] font-semibold text-stage-text">
      {children}
    </span>
  )
}

function Dot({ ok }: { ok: boolean }) {
  return <i className={cx('size-2 rounded-full', ok ? 'bg-stage-signal' : 'bg-stage-caution')} aria-hidden />
}

/** 대기실 화면: 원형 진행 고리 + 카운트다운. 시각 계산은 감싸는 쪽(데모·실전)이 한다 */
function WaitingStage({
  view,
  left,
  total,
  chips,
  footer,
  proctoring,
  camera,
}: {
  view: ExamView
  left: number
  total: number
  chips: ReactNode
  footer: ReactNode
  proctoring: boolean
  camera: boolean
}) {
  const reduce = useReducedMotion()
  const mm = String(Math.floor(left / 60)).padStart(2, '0')
  const ss = String(left % 60).padStart(2, '0')
  const R = 150
  const C = 2 * Math.PI * R
  const urgent = left <= 10
  return (
    <div className="flex flex-col items-center">
      <div className="flex items-center gap-3">{chips}</div>

      <div className="relative mt-[clamp(12px,3vh,40px)] size-[clamp(220px,40vh,360px)]">
        <svg viewBox="0 0 360 360" className="absolute inset-0 -rotate-90" aria-hidden>
          <defs>
            <linearGradient id="wait-ring" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" style={{ stopColor: 'var(--color-stage-brand)' }} />
              <stop offset="100%" style={{ stopColor: 'var(--color-stage-blue)' }} />
            </linearGradient>
          </defs>
          <circle cx="180" cy="180" r={R} fill="none" stroke="var(--color-stage-line)" strokeWidth="6" />
          <circle
            cx="180"
            cy="180"
            r={R}
            fill="none"
            stroke="url(#wait-ring)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * Math.min(1, left / Math.max(1, total))}
            style={{
              transition: 'stroke-dashoffset 1s linear',
              filter: 'drop-shadow(0 0 12px color-mix(in srgb, var(--color-stage-brand) 70%, transparent))',
            }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="label text-stage-muted">STARTS IN</span>
          <motion.div
            key={urgent ? left : 'calm'}
            initial={urgent && !reduce ? { scale: scale.pop } : false}
            animate={{ scale: 1 }}
            transition={{ duration: duration.fast }}
            className={cx(
              'tnum font-mono text-[clamp(56px,10.5vh,96px)] leading-none font-semibold tracking-[-0.04em]',
              urgent ? 'text-stage-caution' : 'text-stage-text',
            )}
            style={{ textShadow: '0 0 40px color-mix(in srgb, var(--color-stage-brand) 55%, transparent)' }}
            role="timer"
            aria-live="off"
          >
            {mm}:{ss}
          </motion.div>
          <span className="tnum mt-1 font-mono text-[14px] text-stage-muted">시작 {view.start}</span>
        </div>
      </div>

      <RotatingTips proctoring={proctoring} camera={camera} />

      <div className="mt-[clamp(12px,3vh,40px)] flex items-center gap-4">{footer}</div>
    </div>
  )
}

const secondsUntil = (atMs: number, offsetMs: number) => Math.max(0, Math.ceil((atMs - (Date.now() + offsetMs)) / 1000))

/**
 * 실제 대기실: 서버 시각 기준으로 시작 시각까지 센다. 시작 시각이 되면 시작 API 를 부르고 응시 화면으로 간다.
 * PC 시계가 서버보다 빨라 "아직 시작 시각이 아닙니다"가 오면 1초 뒤 다시 부른다 (판단은 서버만 한다).
 */
function LiveWaitingRoom({ invite, info, offsetMs, view }: { invite: string; info: EntryInfo; offsetMs: number; view: ExamView }) {
  const navigate = useNavigate()
  const cam = useCamHub()
  const startsAt = Date.parse(info.startsAt)
  const [left, setLeft] = useState(() => secondsUntil(startsAt, offsetMs))
  const [total] = useState(() => Math.max(60, secondsUntil(startsAt, offsetMs)))
  const [error, setError] = useState<string | null>(null)
  const starting = useRef(false)
  const fullscreen = useFullscreen()
  // 감독 회차는 세 채널이 모두 연결돼야 응시를 시작한다 (대기실에서 끊기면 다시 연결할 때까지 기다린다)
  // (테스트용 "점검 건너뛰기"를 고른 응시는 카메라 없이 시험 화면을 확인하려는 것이라 예외)
  // 서버 추론을 끈 회차는 카메라를 쓰지 않으므로 연결을 기다리지 않는다
  const cameraOn = info.proctoring && serverVisionActive(info)
  const channelsReady = !cameraOn || checksSkipped() || allUp(channelUp(cam))

  useEffect(() => {
    if (info.startedAt) return // 같은 탭에서 이어 들어온 경우: 이미 입장해 있다
    proctorApi.enter(invite).catch((e: Error) => setError(e.message))
  }, [invite, info.startedAt])

  // 새로 고침하거나 링크로 다시 들어오면(이미 시작한 응시자는 바로 이 대기실로 온다) 웹캠 연결이 사라진다.
  // 웹캠은 환경 점검 화면과 응시 화면에서만 열리므로, 여기서도 다시 열어 둔다. 그래야 "웹캠이 연결되면 시작합니다"에서 멈추지 않는다.
  // 실패하면 허브가 오류를 갖고 있고, 아래에서 "웹캠 다시 연결"로 다시 시도할 수 있다.
  useEffect(() => {
    if (!cameraOn || checksSkipped()) return
    camHub.openCamera().catch(() => undefined)
  }, [cameraOn])

  useEffect(() => {
    const id = window.setInterval(() => setLeft(secondsUntil(startsAt, offsetMs)), 250)
    return () => window.clearInterval(id)
  }, [startsAt, offsetMs])

  useEffect(() => {
    if (left > 0 || !channelsReady || starting.current) return
    starting.current = true
    let alive = true
    let retryTimer: number | undefined
    const tryStart = async () => {
      try {
        const next = await proctorApi.start(invite)
        if (!alive) return
        const first = next.taskIds.map((t) => next.attempts[t]).find(Boolean)
        if (!first) throw new Error('응시를 만들지 못했습니다. 기업 담당자에게 문의해 주세요.')
        saveLiveExam({
          invite,
          title: next.sessionTitle,
          startsAt: next.startsAt,
          endsAt: next.endsAt,
          proctoring: next.proctoring,
          serverVision: serverVisionActive(next),
          attempts: next.attempts,
          serverOffsetMs: offsetMs,
        })
        navigate(`/exam/${encodeURIComponent(first)}?mode=live`, { replace: true })
      } catch (e) {
        if (!alive) return
        const message = e instanceof Error ? e.message : String(e)
        if (message.includes('아직 시작 시각이 아닙니다')) retryTimer = window.setTimeout(() => void tryStart(), START_RETRY_MS)
        else setError(message)
      }
    }
    void tryStart()
    return () => {
      alive = false
      window.clearTimeout(retryTimer)
      // 효과가 정리된 뒤 다시 돌면(개발 StrictMode 의 이중 실행, 연결 상태 변화) 시작을 다시 시도해야 한다.
      // 여기서 풀지 않으면 첫 요청의 결과는 버려지고 두 번째 실행은 "이미 시작함"으로 건너뛰어 영영 멈춘다.
      // 서버는 두 번 불러도 응시를 한 번만 만든다(대상자 행 잠금).
      starting.current = false
    }
  }, [left, invite, offsetMs, navigate, channelsReady])

  const chips = cameraOn ? (
    <>
      <StageChip>
        <Dot ok={cam.camera === 'ready'} /> 카메라 {cam.camera === 'ready' ? '정상' : '확인 필요'}
      </StageChip>
      {(PHONE_CAM_ENABLED || cam.serverMode) && (
        <StageChip>
          <Dot ok={cam.phone === 'connected'} /> 휴대폰 캠 {cam.phone === 'connected' ? '연결됨' : '미연결'}
        </StageChip>
      )}
      {SCREEN_SHARE_ENABLED && (
        <StageChip>
          <Dot ok={cam.screen === 'sharing'} /> 화면 공유 {cam.screen === 'sharing' ? '공유 중' : '미연결'}
        </StageChip>
      )}
    </>
  ) : (
    <StageChip>
      <Dot ok /> 입장 완료
    </StageChip>
  )
  const camError = cameraOn && !checksSkipped() && cam.camera === 'error' ? (cam.error ?? '웹캠을 열지 못했습니다.') : null
  const footer =
    error || camError ? (
      <div className="flex flex-col items-center gap-2">
        <p role="alert" className="text-[14px] text-stage-alert">
          {error ?? camError}
        </p>
        {!error && camError && (
          <Button
            variant="ghost"
            size="sm"
            className="border border-stage-line text-stage-text!"
            onClick={() => void camHub.reconnectWebcam().catch(() => undefined)}
          >
            웹캠 다시 연결
          </Button>
        )}
      </div>
    ) : (
      <span className="text-[14px] text-stage-muted">
        {left <= 0 && !channelsReady
          ? '필요한 카메라 연결이 모두 되면 시험을 시작합니다.'
          : left > 0
            ? '시작 시각이 되면 자동으로 시작합니다. 이 화면을 닫지 마세요.'
            : '시험을 시작하는 중입니다'}
      </span>
    )
  const extras = (
    <>
      {info.proctoring && !fullscreen && (
        <Button variant="ghost" size="sm" className="border border-stage-line text-stage-text!" onClick={enterFullscreen}>
          전체 화면 켜기
        </Button>
      )}
      {SCREEN_SHARE_ENABLED && info.proctoring && cam.screen !== 'sharing' && (
        <div className="w-full max-w-[420px] text-text">
          <ScreenShareCard compact />
        </div>
      )}
    </>
  )
  return (
    <>
      <WaitingStage
        view={view}
        left={left}
        total={total}
        chips={chips}
        footer={
          <>
            {footer}
            {extras}
          </>
        }
        proctoring={info.proctoring}
        camera={cameraOn}
      />
    </>
  )
}

type LiveEntry = { status: 'loading' | 'ok' | 'error'; info?: EntryInfo; offsetMs: number; error?: string }

const PHASE_REFRESH_MARGIN_MS = 500
const MAX_TIMER_MS = 2_147_000_000

function useLiveEntry(invite: string | null): LiveEntry {
  const query = useQuery({ ...liveEntryGateQuery(invite ?? ''), enabled: !!invite })
  const { refetch } = query
  const info = query.data?.info
  const startsAt = info?.startsAt
  const endsAt = info?.endsAt
  const serverNowIso = info?.serverNow // 다시 읽을 때마다 바뀌므로, 지난 시각 다음의 타이머를 새로 건다
  const offsetMs = query.data?.offsetMs ?? 0
  // 시작·종료 시각이 지나면 화면의 회차 상태(phase)가 낡으므로, 그 시각(서버 시각 기준) 직후에 다시 불러온다.
  useEffect(() => {
    if (!startsAt || !endsAt) return
    const serverNow = Date.now() + offsetMs
    const nextAt = [startsAt, endsAt]
      .map((t) => Date.parse(t))
      .filter((t) => t > serverNow)
      .sort((a, b) => a - b)[0]
    if (nextAt === undefined) return
    // setTimeout 최대치(약 24.8일)를 넘으면 즉시 실행되므로 상한을 둔다
    const delay = Math.min(nextAt - serverNow + PHASE_REFRESH_MARGIN_MS, MAX_TIMER_MS)
    const timer = window.setTimeout(() => void refetch(), delay)
    return () => window.clearTimeout(timer)
  }, [startsAt, endsAt, serverNowIso, offsetMs, refetch])
  if (info) return { status: 'ok', info, offsetMs }
  if (query.isError) return { status: 'error', offsetMs: 0, error: query.error.message }
  return { status: 'loading', offsetMs: 0 }
}

function EntryNotice({
  title,
  reason,
  body,
  status,
}: {
  title: string
  /** 기다리는 안내라 화면 낭독기가 바뀔 때 읽어 주게 한다 */ status?: boolean
  /** 서버가 알려 준 이유. 안내 문장과 이어 붙이면 문장이 섞이므로 따로 한 줄로 보인다 */ reason?: string | null
  body: string
}) {
  return (
    <Glass role={status ? 'status' : undefined} className="w-[640px] rounded-2xl bg-white/85! p-12 text-center shadow-lg!">
      <h1 className="text-[26px] leading-9 font-bold tracking-[-0.02em] text-text">{title}</h1>
      {reason && <p className="mt-4 text-[16px] leading-7 font-medium break-keep text-text">{reason}</p>}
      <p className={cx('text-[16px] leading-7 break-keep text-text-muted', reason ? 'mt-1' : 'mt-4')}>{body}</p>
    </Glass>
  )
}

function noticeFor(live: LiveEntry): ReactNode {
  const info = live.info
  if (live.status === 'loading') return <EntryNotice title="입장 링크를 확인하는 중입니다" body="잠시만 기다려 주세요." />
  if (live.status === 'error')
    return (
      <EntryNotice
        title="입장할 수 없습니다"
        reason={live.error?.trim()}
        body="메일의 입장 링크를 다시 확인하거나 기업 담당자에게 문의하세요."
      />
    )
  if (info?.submittedAt) return <EntryNotice title="이미 제출한 시험입니다" body="결과는 기업에서 직접 안내합니다. 수고하셨습니다." />
  if (info?.phase === 'CANCELED')
    return <EntryNotice title="취소된 시험입니다" body="기업 담당자가 이 시험을 취소했습니다. 자세한 내용은 기업에 문의해 주세요." />
  if (info?.phase === 'ENDED') return <EntryNotice title="시험 시간이 끝났습니다" body="종료 시각이 지나 더 이상 입장할 수 없습니다." />
  // 시험 중 연결이 끊긴 뒤 유예(5분) 안에 돌아오지 못한 경우
  if (info?.linkExpired) {
    return (
      <EntryNotice
        title="입장 링크가 만료되었습니다"
        body="시험 중 연결이 끊긴 뒤 유예 시간(5분) 안에 돌아오지 못해 이 링크로는 더 이상 입장할 수 없습니다. 이 기록은 감독 기록에 남았습니다. 기업 담당자에게 문의해 주세요."
      />
    )
  }
  // 회차는 서버 추론 감독(v3 동의)을 요구하는데 이 프런트 빌드는 스위치가 꺼져 있다 (배포 설정 불일치).
  // 그대로 두면 v2 동의가 거절되고 QR 도 나오지 않으므로, 응시자가 헤매지 않게 여기서 멈추고 안내한다.
  if (info && (info.serverVision === true || info.consentVersionRequired === 'v3') && !SERVER_VISION_ENABLED) {
    return (
      <EntryNotice
        title="지금은 이 시험에 입장할 수 없습니다"
        body="시험 환경 설정에 문제가 있어 감독 연결을 준비하지 못했습니다. 응시자의 잘못이 아닙니다. 기업 담당자에게 알려 주세요."
      />
    )
  }
  // 서버 추론 회차인데 추론 서버가 아직 준비되지 않았다: 입장 단계를 보이지 않고 기다린다. 입장 정보를 10초마다 다시 읽다가 준비되면 화면이 알아서 넘어간다.
  // 이미 시작한 응시자는 서버가 막지 않으므로(유예 안 재입장) 여기서도 막지 않는다.
  if (serverVisionWaiting(info) && !info?.startedAt) {
    return (
      <EntryNotice
        status
        title="카메라 감독을 준비하고 있습니다"
        body="이 시험은 AI 카메라 감독이 켜져야 입장할 수 있습니다. 감독 서버가 준비되면 이 화면이 자동으로 다음 단계로 넘어갑니다. 창을 닫지 말고 잠시 기다려 주세요. 시작 시각이 가까운데도 계속 이 화면이면 기업 담당자에게 문의해 주세요."
      />
    )
  }
  return null
}

export default function Entry() {
  // 토큰은 처음 한 번 읽어 이 탭에 저장하고 주소에서 지운다 (공용 PC 의 브라우저 기록에 토큰이 남지 않게). 새로고침하면 저장된 토큰으로 이어진다
  const [invite] = useState(() => resolveEntryInvite(window.location.search))
  useEffect(() => {
    const { pathname, search, hash } = window.location
    const clean = entryUrlWithoutInvite(pathname, search, hash)
    if (clean) window.history.replaceState(window.history.state, '', clean)
  }, [])
  const viaLink = invite !== null
  const live = useLiveEntry(viaLink ? invite : null)
  const info = live.info
  // 끝났거나(취소·제출 포함) 더 쓸 일 없는 링크는 저장해 둔 토큰도 지운다
  const finished = !!info && (info.phase === 'ENDED' || info.phase === 'CANCELED' || !!info.submittedAt)
  useEffect(() => {
    if (finished) clearEntryInvite()
  }, [finished])
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState(1)
  const [consentBusy, setConsentBusy] = useState(false)
  const [consentError, setConsentError] = useState<string | null>(null)
  const view = info ? toView(info) : null

  // 실전 입장: 카메라 허브를 이 응시자로 연결해 휴대폰 QR 을 미리 받아 둔다
  // 서버 추론 회차는 v3 동의가 저장돼야 백엔드가 /ws/vision 을 받는다(CONSENT_REQUIRED). 처음 입장이면 동의 단계(afterConsent)에서 연다
  useEffect(() => {
    if (!invite || !info?.proctoring) return
    const server = serverVisionActive(info)
    if (!server) {
      camHub.connect(invite, { browserOnly: true }) // 서버 추론을 끈 회차: 카메라 없이 브라우저 이벤트만
      return
    }
    if (!info.consented) return
    camHub.connect(invite, { serverVision: server })
  }, [invite, info])

  const go = (to: number) => {
    setDir(to > step ? 1 : -1)
    setStep(to)
  }
  const next = () => go(step + 1)
  const back = () => go(step - 1)
  /**
   * 동의 다음: 감독 회차면 환경 점검으로, 아니면 동의만 저장하고 대기실로.
   * 서버 추론 회차는 사진을 보내기 전에 v3 동의를 먼저 저장하고 /ws/vision 을 연다
   * (점검 결과는 점검을 마칠 때 동의와 함께 다시 저장해 덮어쓴다).
   */
  const afterConsent = async () => {
    if (!invite || !info) return next()
    const server = info.proctoring && serverVisionActive(info)
    setConsentBusy(true)
    setConsentError(null)
    try {
      if (server) {
        await proctorApi.consent(invite, { stage: 'consent' }, cameraConsent(true).version)
        camHub.connect(invite, { serverVision: true, force: true })
        next()
      } else {
        // 서버 추론을 끈 회차(또는 감독 없는 회차): 환경 점검(카메라) 없이 동의만 저장하고 대기실로
        await proctorApi.consent(
          invite,
          info.proctoring ? { browserOnly: true } : { proctoring: false },
          consentVersionFor(false, info.proctoring),
        )
        go(3)
      }
    } catch (e) {
      setConsentError(e instanceof Error ? e.message : String(e))
    } finally {
      setConsentBusy(false)
    }
  }

  // 이미 시작한 응시자가 링크로 다시 들어오면 바로 대기실 → 시작(중복 생성 없음) → 응시 화면
  const resumed = !!info?.startedAt && !info.submittedAt && info.phase === 'LIVE' && !info.linkExpired
  const shownStep = resumed ? 3 : step
  const notice = viaLink ? noticeFor(live) : null
  const showSteps = viaLink && !notice && !!view
  const waiting = showSteps && shownStep === 3

  const header = (
    <header
      className={cx(
        'relative z-20 grid h-16 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-6 px-8',
        waiting ? 'border-b border-stage-line' : 'glass rounded-none! border-0! border-b! border-line/70! shadow-none!',
      )}
    >
      <div className="flex items-center gap-4">
        <Logo linked={false} className={waiting ? 'text-stage-text!' : undefined} />
        <span
          className={cx(
            'glow inline-flex h-[22px] items-center rounded-sm px-1.5 font-mono text-[12px] font-semibold tracking-[0.08em]',
            waiting
              ? 'bg-stage-alert/15 text-stage-alert [--glow:var(--color-stage-alert)]'
              : 'bg-alert/12 text-alert [--glow:var(--color-alert)]',
          )}
        >
          LIVE EXAM
        </span>
      </div>
      <span aria-hidden />
      {showSteps && view ? (
        <span className={cx('justify-self-end truncate text-[13px] font-medium', waiting ? 'text-stage-muted' : 'text-text-muted')}>
          {view.company ? `${view.company} │ ` : ''}
          {view.title}
        </span>
      ) : (
        <span aria-hidden />
      )}
    </header>
  )
  const journey = showSteps ? <Journey current={shownStep} stage={waiting} skipEnv={!!info && !serverVisionActive(info)} /> : null
  const stepBody = invite && info && view && (
    <>
      {shownStep === 0 && <InfoStep view={view} onNext={next} />}
      {shownStep === 1 && (
        <ConsentStep view={view} busy={consentBusy} error={consentError} onNext={() => void afterConsent()} onBack={back} />
      )}
      {shownStep === 2 && <LiveEnvStep invite={invite} serverVision={serverVisionActive(info)} onNext={next} onBack={back} />}
      {shownStep === 3 && <LiveWaitingRoom invite={invite} info={info} offsetMs={live.offsetMs} view={view} />}
    </>
  )
  const body = (
    <AnimatePresence mode="wait" custom={dir}>
      <motion.div
        key={!viaLink ? 'no-link' : notice ? 'notice' : shownStep}
        custom={dir}
        initial={{ opacity: 0, x: dir * 48 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: dir * -48 }}
        transition={{ duration: duration.normal, ease: easing.standard }}
      >
        {!viaLink && <NoLink />}
        {notice}
        {showSteps && stepBody}
      </motion.div>
    </AnimatePresence>
  )
  return (
    <div className="relative isolate flex min-h-full flex-col overflow-x-clip">
      <NoticeBanner invite={viaLink ? invite : null} />
      {waiting ? (
        <StageSection shape="inset" className="flex min-h-full flex-1 flex-col rounded-none! border-0! shadow-none!" aria-label="대기실">
          <div className="flex min-h-full flex-col">
            {header}
            {journey}
            <main className="flex flex-1 justify-center px-8 py-[clamp(12px,3.5vh,40px)]">{body}</main>
          </div>
        </StageSection>
      ) : (
        <>
          <Aurora variant="full" />
          {header}
          {journey}
          <main className="relative z-10 flex flex-1 justify-center px-8 py-10">{body}</main>
        </>
      )}
    </div>
  )
}
