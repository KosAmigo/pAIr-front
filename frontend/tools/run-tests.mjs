// package.json 의 test:* 스크립트를 전부 차례로 돌린다. 새 test:* 스크립트는 따로 등록하지 않아도 CI 에 포함된다.
// 하나가 실패해도 끝까지 돌려 실패한 목록을 한꺼번에 보여준다.
// 사용: npm test
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const names = Object.keys(pkg.scripts).filter((n) => n.startsWith('test:'))

const failed = []
for (const name of names) {
  console.log(`\n=== npm run ${name}`)
  const r = spawnSync('npm', ['run', '--silent', name], { stdio: 'inherit', shell: true }) // NOSONAR: 개발자 PC 의 npm 을 쓰는 개발 도구
  if (r.status !== 0) failed.push(name)
}

console.log(`\n${names.length}개 중 ${names.length - failed.length}개 통과`)
if (failed.length > 0) {
  console.error(`실패: ${failed.join(', ')}`)
  process.exit(1)
}
