import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs'
import { join, relative, resolve, dirname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const flag = (n) => args.includes(n)
const opt = (n) => {
  const i = args.indexOf(n)
  return i >= 0 ? args[i + 1] : undefined
}
const root = resolve(opt('--root') ?? join(here, '..'))
const baselinePath = opt('--baseline') ?? join(here, 'rules-baseline.json')

const DOMAIN_ICONS = ['FileStack', 'Code2', 'FileText', 'UserRoundCheck', 'Building2']

const RULES = {
  'query-key-literal': {
    fix: '쿼리 키를 직접 쓰지 말고 src/data/queryKeys.ts 에 추가해 queryKeys.xxx 로 쓴다 (같은 키를 쓰는 화면이 어긋난다).',
    skip: (f) => f.endsWith('src/data/queryKeys.ts'),
    scan: (src) => [...src.matchAll(/queryKey:\s*\[/g)].map((m) => m.index),
  },
  'domain-icon-import': {
    fix: `과제·개발·비개발·자가진단·실전 아이콘은 lucide-react 에서 직접 가져오지 말고 src/components/domainIcons.ts 의 TaskIcon·TRACK_ICON·trackIconOf·USAGE_ICON 을 쓴다. (${DOMAIN_ICONS.join(', ')})`,
    skip: (f) => f.endsWith('src/components/domainIcons.ts'),
    scan: (src) => {
      const hits = []
      for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]lucide-react['"]/g)) {
        const names = m[1].split(',').map((s) => s.trim().split(/\s+as\s+/)[0])
        if (names.some((n) => DOMAIN_ICONS.includes(n))) hits.push(m.index)
      }
      return hits
    },
  },
  'effect-fetch-state': {
    fix: 'useEffect 에서 API 를 불러 useState 에 담지 않는다. src/data/ 에 쿼리 옵션(키+함수)을 두고 화면에서 useQuery 로 쓴다 (docs: pAIr-docs/설계/프런트_상태관리.md).',
    skip: () => false,
    scan: (src) => {
      const hits = []
      for (const m of src.matchAll(/useEffect\(\s*\(\)\s*=>\s*\{/g)) {
        let depth = 1
        let i = m.index + m[0].length
        const start = i
        while (i < src.length && depth > 0) {
          const c = src[i++]
          if (c === '{') depth++
          else if (c === '}') depth--
        }
        const body = src.slice(start, i)
        if (/\b(api|consoleApi|grader)\.\w+\(|\bfetch\(/.test(body) && /\bset[A-Z]\w*\(/.test(body)) hits.push(m.index)
      }
      return hits
    },
  },
}

function* walk(dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) yield* walk(p)
    else if (/\.(ts|tsx)$/.test(n)) yield p
  }
}

const found = {}
const lineOf = (src, idx) => src.slice(0, idx).split('\n').length
for (const file of walk(join(root, 'src'))) {
  const rel = relative(root, file).split(sep).join('/')
  const src = readFileSync(file, 'utf8')
  for (const [name, rule] of Object.entries(RULES)) {
    if (rule.skip(rel)) continue
    const hits = rule.scan(src)
    if (hits.length) (found[name] ??= {})[rel] = { count: hits.length, lines: hits.map((i) => lineOf(src, i)) }
  }
}

if (flag('--update')) {
  const base = {}
  for (const [n, files] of Object.entries(found)) base[n] = Object.fromEntries(Object.entries(files).map(([f, v]) => [f, v.count]))
  writeFileSync(baselinePath, JSON.stringify(base, null, 2) + '\n')
  console.log('baseline 갱신:', baselinePath)
  process.exit(0)
}

const baseline = existsSync(baselinePath) && !flag('--no-baseline') ? JSON.parse(readFileSync(baselinePath, 'utf8')) : {}
let bad = 0
for (const [name, files] of Object.entries(found)) {
  for (const [f, v] of Object.entries(files)) {
    const allowed = baseline[name]?.[f] ?? 0
    if (v.count > allowed) {
      bad++
      console.error(`[${name}] ${f}:${v.lines.join(',')} — 새 위반 ${v.count - allowed}건 (허용 ${allowed})\n  → ${RULES[name].fix}`)
    }
  }
}
if (bad) {
  console.error(`\n규칙 위반 ${bad}곳`)
  process.exit(1)
}
console.log('check:rules 통과')
