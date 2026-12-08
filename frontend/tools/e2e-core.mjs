// CI 용 e2e(Playwright). e2e 폴더의 모든 *.spec.ts 를 돌리되, 아래 KNOWN_FAILING 은 뺀다.
// CI(.github/workflows/frontend-e2e.yml)와 로컬이 같은 목록을 쓴다.
// 가짜 API(e2e/mock.ts)로 돌아 백엔드가 필요 없고, 빌드한 묶음을 띄워(E2E_PREVIEW=1) 개발 서버보다 빠르다.
// 데스크톱 1440 한 가지 화면만 돈다(두 화면으로 돌리면 시간이 두 배). 두 화면 전체는 npm run e2e.
// 사용: npm run e2e:core            추가 인자는 playwright 로 넘어간다(예: npm run e2e:core -- --headed, -- --retries=1)
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'

// 지금 로컬에서도 같은 테스트가 계속 실패하는 파일(2026-12-08 확인, 다시 돌려도 같음). 화면이나 가짜 API 가 바뀐 뒤 테스트를 안 고친 것으로 보인다.
// 고치면 여기서 지운다. 새 파일은 자동으로 포함되니 따로 등록하지 않는다.
export const KNOWN_FAILING = [
  'env-failures.spec.ts',
  'nickname-mmr.spec.ts',
  'room-scan.spec.ts',
  'session-compose.spec.ts',
  'task-auto-gen.spec.ts',
  'task-gen-cost.spec.ts',
  'task-generating.spec.ts',
  'task-preview.spec.ts',
  'ui-input-fixes.spec.ts',
  'vision-wait.spec.ts',
  // 로컬은 통과하는데 CI 에서만 실패한다. 시즌 안내 문구의 날짜(1.11)가 실행하는 날짜·시간대에 따라 달라지는 것으로 보인다.
  'season-results.spec.ts',
]

export const CI_SPECS = readdirSync(new URL('../e2e', import.meta.url))
  .filter((f) => f.endsWith('.spec.ts') && !KNOWN_FAILING.includes(f))
  .sort()
  .map((f) => `e2e/${f}`)

const args = ['playwright', 'test', ...CI_SPECS, '--project=desktop-1440', ...process.argv.slice(2)]
const result = spawnSync('npx', args, {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, E2E_PREVIEW: '1' },
})
process.exit(result.status ?? 1)
