// 입력 중 오류 밑줄: 서버(/diagnostics)에 보낼 파일을 고르고, 편집기에 그릴 오류를 고르는 규칙.
import type { CompileDiagnostic } from '../api'

/** 입력이 멈추고 이만큼 지나면 분석을 요청한다 (밀리초) */
export const DIAGNOSTICS_DELAY_MS = 700

/** 서버가 분석하는 파일: 작업 폴더의 .java (서버의 빌드와 같은 규칙) */
export const isJavaSource = (path: string) => (path.startsWith('src/') || path.startsWith('test/')) && path.endsWith('.java')

/** 화면에 열려 있는 파일 중 분석에 보낼 것만. 서버가 저장된 나머지 파일과 합쳐 분석한다 */
export function javaSources(contents: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(contents).filter(([path]) => isJavaSource(path)))
}

/** C++ 소스: 작업 폴더의 .cpp·.h·.hpp. 서버가 실제 컴파일러로 검사한다 */
export const isCppSource = (path: string) => (path.startsWith('src/') || path.startsWith('test/')) && /\.(cpp|h|hpp)$/.test(path)

/** Python 소스: 작업 폴더의 .py. 서버가 샌드박스에서 문법과 정의되지 않은 이름을 검사한다 */
export const isPythonSource = (path: string) => (path.startsWith('src/') || path.startsWith('test/')) && path.endsWith('.py')

/** Python·C++ 검사는 요청마다 컨테이너를 띄우므로 Java 보다 오래 기다린다 (밀리초) */
export const CPP_DIAGNOSTICS_DELAY_MS = 2500

/** 입력 중 서버에 오류 분석을 맡길 파일과 입력이 멈춘 뒤 기다릴 시간. 서버가 분석하는 언어(Java, Python, C++)의 파일이 없으면 null */
export function liveTarget(contents: Record<string, string>): { files: Record<string, string>; delayMs: number } | null {
  const java = javaSources(contents)
  if (Object.keys(java).length) return { files: java, delayMs: DIAGNOSTICS_DELAY_MS }
  const sandbox = Object.fromEntries(Object.entries(contents).filter(([path]) => isCppSource(path) || isPythonSource(path)))
  return Object.keys(sandbox).length ? { files: sandbox, delayMs: CPP_DIAGNOSTICS_DELAY_MS } : null
}

export type EditorMark = { line: number; column: number; message: string; severity: 'error' | 'warning' }

/** 지금 보는 파일의 밑줄. 실시간 분석 결과가 있으면 그것을, 없으면 마지막 빌드 결과를 쓴다 */
export function marksFor(file: string | null, live: CompileDiagnostic[] | null, built: CompileDiagnostic[] | undefined): EditorMark[] {
  return (live ?? built ?? [])
    .filter((d) => d.file === file)
    .map((d) => ({ line: d.line, column: d.column, message: d.message, severity: d.severity }))
}

/** 서버가 돌려주는 자동 완성 후보 (POST /attempts/{id}/complete) */
export type CompletionItem = {
  name: string
  kind: 'method' | 'field' | 'variable' | 'class'
  signature: string
  hasParams: boolean
  /** 이 클래스를 쓰려고 파일에 넣어야 할 import 의 정식 이름. 이미 쓸 수 있으면 없음 */
  importName?: string | null
}

/** CodeMirror 목록의 아이콘 종류 */
export const completionType = (kind: CompletionItem['kind']) => (kind === 'field' ? 'property' : kind)

/**
 * 자동 완성을 서버에 물어볼 자리인지. 점 뒤이거나(글자가 없어도), 이름 글자를 한 글자 이상 쳤을 때.
 * 숫자로 시작하는 글자(리터럴)나, 글자를 안 쳤는데 점도 없으면(Ctrl+Space 로 직접 연 경우만) 묻지 않는다.
 */
export function shouldAskCompletion(word: string, charBefore: string, explicit: boolean): boolean {
  if (word && /^[0-9]/.test(word)) return false
  return charBefore === '.' || word.length > 0 || explicit
}

/** 후보를 고르면 넣을 글자와, 넣은 뒤 커서 위치(넣기 시작한 자리 기준). 인자가 있는 메서드는 괄호 안에 커서를 둔다 */
export function completionInsert(item: CompletionItem): { text: string; cursor: number } {
  if (item.kind !== 'method') return { text: item.name, cursor: item.name.length }
  return { text: `${item.name}()`, cursor: item.hasParams ? item.name.length + 1 : item.name.length + 2 }
}

/** 서버가 돌려주는 정의 위치 (POST /attempts/{id}/definition). 줄·열은 1부터 */
export type DefinitionTarget = { file: string; line: number; column: number; kind: string; name: string }

/** 줄·열(1부터)을 문서 안 글자 위치로. 문서 밖이면 가장 가까운 끝으로 맞춘다 */
export function posOf(lineStarts: number[], docLength: number, line: number, column: number): number {
  const index = Math.min(Math.max(line, 1), lineStarts.length) - 1
  const start = lineStarts[index] ?? 0
  const end = index + 1 < lineStarts.length ? lineStarts[index + 1] - 1 : docLength
  return Math.min(start + Math.max(column, 1) - 1, end)
}

/** 자바 키워드·리터럴. 서버 호출 없이 편집기에서 바로 완성 목록에 낸다 */
export const JAVA_KEYWORDS = [
  'abstract',
  'assert',
  'boolean',
  'break',
  'byte',
  'case',
  'catch',
  'char',
  'class',
  'continue',
  'default',
  'do',
  'double',
  'else',
  'enum',
  'extends',
  'false',
  'final',
  'finally',
  'float',
  'for',
  'if',
  'implements',
  'import',
  'instanceof',
  'int',
  'interface',
  'long',
  'new',
  'null',
  'package',
  'private',
  'protected',
  'public',
  'record',
  'return',
  'short',
  'static',
  'super',
  'switch',
  'synchronized',
  'this',
  'throw',
  'throws',
  'true',
  'try',
  'var',
  'void',
  'volatile',
  'while',
]

/** C++ 키워드·리터럴. 서버 호출 없이 편집기에서 바로 완성 목록에 낸다 */
export const CPP_KEYWORDS = [
  'alignas',
  'alignof',
  'auto',
  'bool',
  'break',
  'case',
  'catch',
  'char',
  'class',
  'const',
  'consteval',
  'constexpr',
  'continue',
  'decltype',
  'default',
  'delete',
  'do',
  'double',
  'else',
  'enum',
  'explicit',
  'extern',
  'false',
  'float',
  'for',
  'friend',
  'goto',
  'if',
  'inline',
  'int',
  'long',
  'mutable',
  'namespace',
  'new',
  'noexcept',
  'nullptr',
  'operator',
  'private',
  'protected',
  'public',
  'return',
  'short',
  'signed',
  'sizeof',
  'static',
  'static_cast',
  'struct',
  'switch',
  'template',
  'this',
  'throw',
  'true',
  'try',
  'typedef',
  'typename',
  'union',
  'unsigned',
  'using',
  'virtual',
  'void',
  'volatile',
  'while',
]

/** 문법 트리의 이 노드 안(주석, 문자열, 글자)에서는 완성 목록을 열지 않는다 */
export const inCommentOrString = (nodeName: string) => /Comment|String|Text|Char/.test(nodeName)

/**
 * 파일에 `import 정식이름;` 한 줄을 넣을 위치와 글자. 이미 같은 import(또는 그 패키지 전체 import)가 있으면 null.
 * 기존 import 가 있으면 그 맨 아래에, 없으면 package 줄 아래에, 그것도 없으면 맨 위에 넣는다.
 */
export function importEdit(doc: string, qualified: string): { from: number; insert: string } | null {
  const pkg = qualified.slice(0, qualified.lastIndexOf('.'))
  const imports = [...doc.matchAll(/^[ \t]*import[ \t]+(static[ \t]+)?([\w.*]+)[ \t]*;[ \t]*$/gm)]
  if (imports.some((m) => !m[1] && (m[2] === qualified || m[2] === `${pkg}.*`))) return null
  const last = imports[imports.length - 1]
  if (last) return { from: (last.index ?? 0) + last[0].length, insert: `\nimport ${qualified};` }
  const pk = /^[ \t]*package[ \t]+[\w.]+[ \t]*;[ \t]*$/m.exec(doc)
  if (pk) {
    const end = pk.index + pk[0].length
    // 뒤에 빈 줄이 이미 있으면 그대로 쓰고, 없으면 import 아래에 빈 줄을 만든다
    return { from: end, insert: doc.startsWith('\n\n', end) ? `\n\nimport ${qualified};` : `\n\nimport ${qualified};\n` }
  }
  return { from: 0, insert: `import ${qualified};\n\n` }
}
