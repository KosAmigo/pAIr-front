import { canUseSelfDiagnosis, type Role } from '../../auth/auth'

/**
 * 홈 화면의 콘솔·자가진단 버튼을 누구에게 보일지.
 * 로그인 전에는 자가진단만, 일반 회원(USER)은 자가진단만, 기업 계정(매니저·감독관)은 콘솔만, 관리자는 둘 다.
 */
export function homeButtons(signedIn: boolean, role: Role | undefined) {
  return {
    showConsole: signedIn && role !== 'USER',
    showSelf: !signedIn || canUseSelfDiagnosis(role),
  }
}

const TASKS = { label: '자가진단', to: '/tasks' }
const REVIEW = { label: '복기', to: '/review' }
const CONSOLE = { label: '콘솔', to: '/console' }
const FOOTER_LINKS = {
  guest: [TASKS, REVIEW, { label: '회원가입', to: '/signup' }, { label: '기업 도입 문의', to: '/signup?type=company' }],
  USER: [TASKS, REVIEW, { label: '리포트', to: '/reports' }, { label: '랭킹', to: '/ranking' }],
  MANAGER: [CONSOLE],
  PROCTOR: [CONSOLE],
  ADMIN: [TASKS, CONSOLE, { label: '채점 툴', to: '/grader' }],
}

/** 홈 바닥글에 약관 앞으로 놓는 바로가기. 그 역할이 실제로 쓰는 화면만 보인다 */
export function footerLinks(signedIn: boolean, role: Role | undefined) {
  return FOOTER_LINKS[signedIn && role ? role : 'guest']
}
