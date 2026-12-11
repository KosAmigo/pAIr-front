// CI 용 e2e(Playwright). e2e 폴더의 모든 *.spec.ts 를 돌리되, 아래 KNOWN_FAILING 은 뺀다.
// CI(.github/workflows/frontend-e2e.yml)와 로컬이 같은 목록을 쓴다.
// 가짜 API(e2e/mock.ts)로 돌아 백엔드가 필요 없고, 빌드한 묶음을 띄워(E2E_PREVIEW=1) 개발 서버보다 빠르다.
// 데스크톱 1440 한 가지 화면만 돈다(두 화면으로 돌리면 시간이 두 배). 두 화면 전체는 npm run e2e.
// 사용: npm run e2e:core            추가 인자는 playwright 로 넘어간다(예: npm run e2e:core -- --headed, -- --retries=1)
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// 계속 실패해서 CI 에서 뺄 파일. 지금은 없다(2026-12-08 전부 고침). 뺄 때는 파일 이름과 이유를 한 줄로 적고, 고치면 지운다.
// 새 파일은 자동으로 포함되니 따로 등록하지 않는다.
export const KNOWN_FAILING = []

export const CI_SPECS = readdirSync(new URL('../e2e', import.meta.url))
  .filter((f) => f.endsWith('.spec.ts') && !KNOWN_FAILING.includes(f))
  .sort()
  .map((f) => `e2e/${f}`)

// PATH 에서 npx 를 찾지 않고, 지금 돌고 있는 node 와 설치된 Playwright 를 경로로 바로 부른다.
const playwrightCli = fileURLToPath(new URL('../node_modules/@playwright/test/cli.js', import.meta.url))
const args = [playwrightCli, 'test', ...CI_SPECS, '--project=desktop-1440', ...process.argv.slice(2)]
const result = spawnSync(process.execPath, args, {
  stdio: 'inherit',
  env: { ...process.env, E2E_PREVIEW: '1' },
})
process.exit(result.status ?? 1)
