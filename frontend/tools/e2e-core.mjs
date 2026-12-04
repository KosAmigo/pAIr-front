// 핵심 흐름 e2e(Playwright)만 돌린다. CI(.github/workflows/frontend-e2e.yml)와 로컬이 같은 목록을 쓴다.
// 가짜 API(e2e/mock.ts)로 돌아 백엔드가 필요 없고, 빌드한 묶음을 띄워(E2E_PREVIEW=1) 개발 서버보다 빠르다.
// 데스크톱 1440 한 가지 화면만 돈다(55개 전체를 두 화면으로 돌리면 길어진다). 전체는 npm run e2e.
// 사용: npm run e2e:core            추가 인자는 playwright 로 넘어간다(예: npm run e2e:core -- --headed, -- --retries=1)
import { spawnSync } from 'node:child_process'

// 핵심 흐름: 자가진단 응시, 크레딧 충전·부족, 실전 초대 입장, 마이페이지, 과제 목록, 리포트, 권한.
// 흐름을 더하거나 뺄 때는 여기만 고친다.
export const CORE_SPECS = [
  'e2e/self-exam.spec.ts',
  'e2e/self-task-list.spec.ts',
  'e2e/credits.spec.ts',
  'e2e/credit-shortage-popup.spec.ts',
  'e2e/live-invite.spec.ts',
  'e2e/entry-invite-url.spec.ts',
  'e2e/mypage.spec.ts',
  'e2e/report-split.spec.ts',
  'e2e/session-permissions.spec.ts',
]

const args = ['playwright', 'test', ...CORE_SPECS, '--project=desktop-1440', ...process.argv.slice(2)]
const result = spawnSync('npx', args, {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, E2E_PREVIEW: '1' },
})
process.exit(result.status ?? 1)
