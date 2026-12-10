import { lazy, Suspense } from 'react'
import { MotionConfig } from 'motion/react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { AnnouncementBanner } from './components/AnnouncementBanner'
import Dashboard from './pages/Dashboard'
import Report from './pages/Report'
import Reports from './pages/Reports'
import Ranking from './pages/Ranking'
import Review from './pages/Review'
import ReplayRedirect from './pages/ReplayRedirect'
import Entry from './pages/Entry'
import Submitted from './pages/Submitted'
import Tasks from './pages/Tasks'
import Grader from './pages/Grader'
import GraderResult from './pages/GraderResult'
import { useAuth } from './auth/auth'
import { AuthProvider } from './auth/AuthProvider'
import RequireAuth from './auth/RequireAuth'
import { OnboardingGate } from './auth/OnboardingGate'
import Onboarding from './pages/Onboarding'
import CompanyInvite from './pages/CompanyInvite'
import CompanyMembers from './pages/console/CompanyMembers'
import Login, { Signup } from './pages/Login'
import { Privacy, Terms } from './pages/Legal'
import Help from './pages/Help'
import MyPage from './pages/MyPage'
import Credits from './pages/Credits'
import { ConsoleShell } from './components/ConsoleShell'
import ConsoleCompanies, { ConsoleCompanyDetail } from './pages/console/ConsoleCompanies'
import ConsoleMonitoring from './pages/console/ConsoleMonitoring'
import ConsoleStats from './pages/console/ConsoleStats'
import ConsoleVisionServer from './pages/console/ConsoleVisionServer'
import ConsoleUsers from './pages/console/ConsoleUsers'
import ConsoleTaskIssues from './pages/console/ConsoleTaskIssues'
import ConsoleAnnouncements from './pages/console/ConsoleAnnouncements'
import ConsoleTasks from './pages/console/ConsoleTasks'
import ConsoleTaskNew from './pages/console/ConsoleTaskNew'
import ConsoleTasksGenerating from './pages/console/ConsoleTasksGenerating'
import ConsoleTaskEdit from './pages/console/ConsoleTaskEdit'
import ConsoleSessions from './pages/console/ConsoleSessions'
import ConsoleSessionNew from './pages/console/ConsoleSessionNew'
import ConsoleSessionDetail from './pages/console/ConsoleSessionDetail'
import ConsoleAttempt from './pages/console/ConsoleAttempt'

// 응시 화면은 코드 편집기 등으로 무거워 처음 열 때 따로 불러온다(콘솔의 과제 미리보기도 같은 화면을 쓴다)
const RealExam = lazy(() => import('./pages/RealExam'))
const NewExam = lazy(() => import('./pages/RealExam').then((m) => ({ default: m.NewExam })))
const TaskPreview = lazy(() => import('./pages/console/TaskPreview'))

const Home = lazy(() => import('./pages/Home'))
const home = (
  <Suspense fallback={<div className="min-h-full bg-bg" />}>
    <Home />
  </Suspense>
)

// 휴대폰 보조 캠 (실전 시험, PC 화면의 QR 로 들어온다). 분석 모델이 무거워 따로 불러온다
const PhoneCamPage = lazy(() => import('./proctor/react/PhoneCamPage.tsx'))
const phoneCam = (
  <Suspense fallback={<div className="mobile-layout min-h-full bg-bg" />}>
    <PhoneCamPage />
  </Suspense>
)

// 감독 오탐률 측정 (관리자). 분석 모델이 무거워 따로 불러온다
const FalsePositiveLab = lazy(() => import('./proctor/react/FalsePositiveLab.tsx'))
const proctorLab = (
  <Suspense fallback={<div className="min-h-full bg-bg" />}>
    <FalsePositiveLab />
  </Suspense>
)

// 실전 응시(mode=live)는 로그인 없이 본다 (DESIGN.md §7-8). 자가진단 응시는 로그인 확인이 끝난 뒤 비로그인 사용자를 로그인 화면으로 보낸다.
function ExamRoute() {
  const [params] = useSearchParams()
  const { user, loading } = useAuth()
  const loc = useLocation()
  const { sessionId } = useParams()
  if (loading) return null
  if (params.get('mode') !== 'live' && !user) {
    return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  }
  // 응시 ID 가 바뀌면(/exam/A → /exam/B) 화면 상태를 처음부터 다시 만든다
  return <RealExam key={sessionId} />
}

function ConsoleHome() {
  const { user } = useAuth()
  return <Navigate to={user?.role === 'ADMIN' ? '/console/tasks' : '/console/sessions'} replace />
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <BrowserRouter>
          <OnboardingGate>
            <Suspense fallback={<div className="min-h-full bg-bg" />}>
              <Routes>
                <Route path="/" element={home} />
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<Signup />} />
                <Route path="/help" element={<Help />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/company-invite" element={<CompanyInvite />} />
                <Route path="/company-invites/accept" element={<CompanyInvite />} />
                <Route path="/onboarding" element={<Onboarding />} />
                <Route path="/entry" element={<Entry />} />
                <Route path="/proctor/phone" element={phoneCam} />
                <Route path="/exam/:sessionId" element={<ExamRoute />} />
                <Route path="/exam/:sessionId/submitted" element={<Submitted />} />

                {/* 계정 화면과 예전 기록(리포트·복기)은 로그인한 누구나 */}
                <Route element={<RequireAuth />}>
                  <Route path="/mypage" element={<MyPage />} />
                  <Route path="/exam/new" element={<NewExam />} />
                  <Route path="/report/:attemptId" element={<Report />} />
                  <Route path="/replay/:attemptId" element={<ReplayRedirect />} />
                </Route>

                {/* 자가진단·크레딧: 일반 회원과 관리자만. 기업 계정은 콘솔로 보낸다 */}
                <Route
                  element={<RequireAuth roles={['USER', 'ADMIN']} deniedMessage="기업 계정은 자가진단과 크레딧을 이용할 수 없습니다" />}
                >
                  <Route path="/credits" element={<Credits />} />
                  <Route path="/tasks" element={<Tasks />} />
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/review" element={<Review />} />
                  <Route path="/reports" element={<Reports />} />
                  <Route path="/ranking" element={<Ranking />} />
                  <Route path="/history" element={<Navigate to="/review" replace />} />
                </Route>

                <Route element={<RequireAuth roles={['ADMIN']} />}>
                  <Route path="/proctor/lab" element={proctorLab} />
                  <Route element={<ConsoleShell />}>
                    <Route path="/grader" element={<Grader />} />
                    <Route path="/grader/result/:runId/:file" element={<GraderResult />} />
                  </Route>
                </Route>

                <Route element={<RequireAuth roles={['ADMIN']} />}>
                  <Route path="/console/tasks/:taskId/preview" element={<TaskPreview />} />
                </Route>
                <Route element={<RequireAuth roles={['ADMIN', 'MANAGER', 'PROCTOR']} />}>
                  <Route path="/console" element={<ConsoleShell />}>
                    <Route index element={<ConsoleHome />} />
                    <Route path="sessions" element={<ConsoleSessions />} />
                    <Route
                      element={
                        <RequireAuth roles={['MANAGER']} deniedRedirect="/console/sessions" deniedMessage="회차 생성 권한이 없습니다" />
                      }
                    >
                      <Route path="sessions/new" element={<ConsoleSessionNew />} />
                    </Route>
                    <Route element={<RequireAuth roles={['MANAGER']} />}>
                      <Route path="members" element={<CompanyMembers />} />
                    </Route>
                    <Route path="sessions/:sessionId" element={<ConsoleSessionDetail />} />
                    <Route path="sessions/:sessionId/attempts/:attemptId" element={<ConsoleAttempt />} />
                    <Route element={<RequireAuth roles={['ADMIN']} />}>
                      <Route path="tasks" element={<ConsoleTasks />} />
                      <Route path="tasks/new" element={<ConsoleTaskNew />} />
                      <Route path="tasks/generating" element={<ConsoleTasksGenerating />} />
                      <Route path="tasks/:taskId" element={<ConsoleTaskEdit />} />
                      <Route path="companies" element={<ConsoleCompanies />} />
                      <Route path="companies/:companyId" element={<ConsoleCompanyDetail />} />
                      <Route path="users" element={<ConsoleUsers />} />
                      <Route path="task-issues" element={<ConsoleTaskIssues />} />
                      <Route path="announcements" element={<ConsoleAnnouncements />} />
                      <Route path="stats" element={<ConsoleStats />} />
                      <Route path="monitoring" element={<ConsoleMonitoring />} />
                      <Route path="vision-server" element={<ConsoleVisionServer />} />
                    </Route>
                  </Route>
                </Route>

                <Route path="*" element={home} />
              </Routes>
            </Suspense>
          </OnboardingGate>
          <AnnouncementBanner />
        </BrowserRouter>
      </AuthProvider>
    </MotionConfig>
  )
}
