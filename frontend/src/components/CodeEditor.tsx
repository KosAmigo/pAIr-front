import { useEffect, useRef } from 'react'
import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completeAnyWord,
  completionKeymap,
  type CompletionContext,
  type CompletionResult,
} from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { cpp } from '@codemirror/lang-cpp'
import { javaLanguage } from '@codemirror/lang-java'
import { markdown } from '@codemirror/lang-markdown'
import { python } from '@codemirror/lang-python'
import {
  bracketMatching,
  ensureSyntaxTree,
  HighlightStyle,
  indentOnInput,
  LanguageSupport,
  syntaxHighlighting,
  syntaxTree,
} from '@codemirror/language'
import { lintGutter, setDiagnostics, type Diagnostic } from '@codemirror/lint'
import { highlightSelectionMatches, selectNextOccurrence } from '@codemirror/search'
import { Annotation, EditorState, type Extension } from '@codemirror/state'
import { drawSelection, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from '@codemirror/view'
import { styleTags, tags as t } from '@lezer/highlight'
import {
  completionInsert,
  completionType,
  CPP_KEYWORDS,
  importEdit,
  inCommentOrString,
  JAVA_KEYWORDS,
  posOf,
  shouldAskCompletion,
  type CompletionItem,
  type DefinitionTarget,
} from '../lib/liveDiagnostics'

const External = Annotation.define<boolean>()

// 기본 Java 문법 태그에 더해 클래스 선언, 메서드 선언, 필드, 어노테이션을 구분한다.
// (필드 사용처는 this.x 처럼 점으로 접근할 때만 구분된다. 지역 변수와 필드를 완전히 가르려면 언어 서버가 필요하다.)
const javaPlus = new LanguageSupport(
  javaLanguage.configure({
    props: [
      styleTags({
        'ClassDeclaration/Definition InterfaceDeclaration/Definition EnumDeclaration/Definition RecordDeclaration/Definition ConstructorDeclaration/Definition':
          t.className,
        'MethodDeclaration/Definition': t.function(t.definition(t.variableName)),
        'FieldDeclaration/VariableDeclarator/Definition ConstantDeclaration/VariableDeclarator/Definition': t.propertyName,
        'FieldAccess/Identifier': t.propertyName,
        'Annotation/Identifier MarkerAnnotation/Identifier Annotation/ScopedIdentifier/Identifier MarkerAnnotation/ScopedIdentifier/Identifier':
          t.annotation,
      }),
    ],
  }),
)

const v = (name: string) => `var(--color-${name})`

const highlight = HighlightStyle.define([
  {
    tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.modifier, t.moduleKeyword, t.operatorKeyword, t.self, t.null],
    color: v('code-keyword'),
  },
  { tag: [t.string, t.character], color: v('code-string') },
  { tag: [t.integer, t.float, t.number, t.bool, t.annotation], color: v('code-number') },
  { tag: [t.className, t.typeName, t.standard(t.typeName)], color: v('code-type') },
  { tag: [t.function(t.variableName), t.function(t.definition(t.variableName))], color: v('code-method') },
  { tag: t.propertyName, color: v('code-field') },
  { tag: [t.variableName, t.definition(t.variableName), t.labelName], color: v('text') },
  { tag: [t.lineComment, t.blockComment, t.comment], color: v('text-faint'), fontStyle: 'italic' },
  { tag: t.heading, color: v('text'), fontWeight: '700' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strong, fontWeight: '700' },
  { tag: [t.link, t.url], color: v('code-method') },
  { tag: [t.processingInstruction, t.monospace], color: v('code-number') },
])

const theme = EditorView.theme(
  {
    '&': { height: '100%', backgroundColor: v('panel-sunken'), color: v('text'), fontSize: '14px' },
    '.cm-scroller': { fontFamily: '"JetBrains Mono", ui-monospace, Consolas, monospace', lineHeight: '22px' },
    '.cm-content': { padding: '12px 0', caretColor: v('brand') },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: v('brand'), borderLeftWidth: '2px' },
    '&.cm-focused': { outline: 'none' },
    '.cm-gutters': { backgroundColor: v('panel-sunken'), color: v('text-faint'), border: 'none' },
    '.cm-lineNumbers .cm-gutterElement': { padding: '0 16px 0 12px', minWidth: '48px', fontVariantNumeric: 'tabular-nums' },
    // 현재 줄 강조가 불투명하면 콘텐츠 뒤쪽에 그려지는 선택 영역을 덮어 같은 줄에서 드래그한 부분이 안 보인다. 반투명으로 둔다
    '.cm-activeLine': { backgroundColor: `color-mix(in srgb, ${v('panel-raised')} 55%, transparent)` },
    '.cm-activeLineGutter': { backgroundColor: v('panel-raised'), color: v('text-muted') },
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, ::selection': {
      backgroundColor: 'color-mix(in srgb, var(--color-brand) 32%, transparent)',
    },
    '.cm-matchingBracket': { backgroundColor: 'color-mix(in srgb, var(--color-brand) 16%, transparent)', outline: 'none' },
    '.cm-selectionMatch': { backgroundColor: 'color-mix(in srgb, var(--color-text-muted) 20%, transparent)' },
    '.cm-tooltip': { backgroundColor: v('panel-raised'), border: `1px solid ${v('line')}`, color: v('text') },
    '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: v('line-strong'), color: v('text') },
    '.cm-panels': { backgroundColor: v('panel'), color: v('text'), borderColor: v('line') },
    '.cm-panels input, .cm-panels button': { fontFamily: 'inherit' },
    '.cm-diagnostic-error': { borderLeftColor: v('alert') },
    '.cm-lintRange-error': {
      backgroundImage: 'none',
      textDecoration: `underline wavy ${v('alert')}`,
      textUnderlineOffset: '3px',
    },
    '.cm-lint-marker-error': { content: 'none' },
  },
  { dark: true },
)

export type EditorDiagnostic = { line: number; column: number; message: string; severity: 'error' | 'warning' }

function languageFor(path: string): Extension {
  if (path.endsWith('.java')) return javaPlus
  if (path.endsWith('.py')) return python()
  if (/\.(cpp|h|hpp)$/.test(path)) return cpp()
  if (path.endsWith('.md')) return markdown()
  return []
}

/** 입력이 멈추고 이만큼 지나면 Python 구문 오류를 다시 찾는다 (밀리초) */
const SYNTAX_DELAY_MS = 400

/** Python 구문 오류: 파서가 만든 오류 노드 자리(줄 하나에 하나). 서버 호출 없이 입력 중에 보여 준다 */
function pythonSyntaxErrors(state: EditorState): EditorDiagnostic[] {
  const found = new Map<number, EditorDiagnostic>()
  const tree = ensureSyntaxTree(state, state.doc.length, 100) ?? syntaxTree(state)
  tree.iterate({
    enter: (n) => {
      if (!n.type.isError) return
      const line = state.doc.lineAt(n.from)
      // 줄 끝에서 난 오류(콜론·괄호 빠짐)는 폭이 없어 밑줄이 안 보이므로 줄의 마지막 글자에 건다
      const column = n.from === line.to && n.from > line.from ? n.from - line.from : n.from - line.from + 1
      if (!found.has(line.number))
        found.set(line.number, {
          line: line.number,
          column,
          message: '문법 오류가 있어요. 괄호·따옴표·콜론·들여쓰기를 확인해 보세요.',
          severity: 'error',
        })
    },
  })
  return [...found.values()]
}

function toCm(state: EditorState, diags: EditorDiagnostic[]): Diagnostic[] {
  return diags
    .filter((d) => d.line >= 1 && d.line <= state.doc.lines)
    .map((d) => {
      const line = state.doc.line(d.line)
      const from = Math.min(line.from + Math.max(0, d.column - 1), line.to)
      return { from, to: line.to > from ? line.to : from, severity: d.severity, message: d.message }
    })
}

export function CodeEditor({
  path,
  value,
  onChange,
  readOnly = false,
  diagnostics = [],
  onComplete,
  onDefinition,
  onGoto,
  reveal,
}: {
  path: string
  value: string
  onChange?: (value: string) => void
  readOnly?: boolean
  diagnostics?: EditorDiagnostic[]
  /** 커서(offset) 앞 "식." 의 멤버 후보를 서버에 물어본다 */
  onComplete?: (path: string, offset: number) => Promise<CompletionItem[]>
  /** 커서(offset) 위치 이름의 정의를 서버에 물어본다. 없으면 null */
  onDefinition?: (path: string, offset: number) => Promise<DefinitionTarget | null>
  /** 정의를 찾았을 때(Ctrl/⌘+클릭, F12) 그 위치로 가 달라고 알린다. 다른 파일이면 밖에서 열어 준다 */
  onGoto?: (target: DefinitionTarget) => void
  /** 이 줄·열로 커서를 옮기고 화면 가운데로 스크롤한다. nonce 가 바뀔 때마다 다시 옮긴다 */
  reveal?: { line: number; column: number; nonce: number }
}) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const onCompleteRef = useRef(onComplete)
  onCompleteRef.current = onComplete
  const onDefinitionRef = useRef(onDefinition)
  onDefinitionRef.current = onDefinition
  const onGotoRef = useRef(onGoto)
  onGotoRef.current = onGoto

  useEffect(() => {
    if (!host.current) return
    /** 서버 자동 완성: "식." 뒤의 멤버, 또는 이름 글자를 친 자리의 쓸 수 있는 이름. 글자가 이어지면 다시 묻지 않고 걸러 보여 준다 */
    const serverComplete = async (context: CompletionContext): Promise<CompletionResult | null> => {
      const ask = onCompleteRef.current
      const word = context.matchBefore(/\w*/)
      if (!ask || !word) return null
      const before = context.state.sliceDoc(Math.max(0, word.from - 1), word.from)
      if (!shouldAskCompletion(word.text, before, context.explicit)) return null
      const items = await ask(path, context.pos).catch(() => [])
      if (context.aborted || !items.length) return null
      return {
        from: word.from,
        validFor: /^\w*$/,
        options: items.map((item) => ({
          label: item.name,
          detail: item.signature,
          type: completionType(item.kind),
          // import 안 한 라이브러리 클래스는 목록에서 뒤로 보낸다
          boost: item.importName ? -5 : 0,
          apply: (v: EditorView, _c: unknown, from: number, to: number) => {
            const { text, cursor } = completionInsert(item)
            // import 가 필요한 클래스면 이름과 함께 import 문 한 줄도 넣는다 (한 번에 되돌릴 수 있게 한 번의 변경으로)
            const imp = item.importName ? importEdit(v.state.doc.toString(), item.importName) : null
            const shift = imp && imp.from <= from ? imp.insert.length : 0
            v.dispatch({
              changes: imp
                ? [
                    { from: imp.from, insert: imp.insert },
                    { from, to, insert: text },
                  ]
                : { from, to, insert: text },
              selection: { anchor: from + cursor + shift },
              userEvent: 'input.complete',
            })
          },
        })),
      }
    }
    /** 키워드: 이름 글자를 친 자리(점 뒤·주석·문자열 안은 제외)에서 서버 없이 바로 낸다 */
    const keywordComplete =
      (words: string[]) =>
      (context: CompletionContext): CompletionResult | null => {
        const word = context.matchBefore(/\w+/)
        if (!word || /^[0-9]/.test(word.text)) return null
        if (context.state.sliceDoc(Math.max(0, word.from - 1), word.from) === '.') return null
        if (inCommentOrString(syntaxTree(context.state).resolveInner(context.pos, -1).name)) return null
        return { from: word.from, validFor: /^\w*$/, options: words.map((label) => ({ label, type: 'keyword' })) }
      }
    // Java 는 서버 분석 + 키워드. C++ 은 키워드 + 같은 파일에 나온 이름. 그 밖(Python 등)은 언어 패키지가 주는 기본 완성을 쓴다
    const completionSources = path.endsWith('.java')
      ? [serverComplete, keywordComplete(JAVA_KEYWORDS)]
      : /\.(cpp|h|hpp)$/.test(path)
        ? [keywordComplete(CPP_KEYWORDS), completeAnyWord]
        : undefined
    /** 커서(또는 클릭한) 위치 이름의 정의로 간다 */
    const goToDefinition = async (offset: number) => {
      const ask = onDefinitionRef.current
      if (!ask) return
      const target = await ask(path, offset).catch(() => null)
      if (target) onGotoRef.current?.(target)
    }
    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        history(),
        drawSelection(),
        indentOnInput(),
        bracketMatching(),
        closeBrackets(),
        autocompletion({ override: completionSources }),
        highlightActiveLine(),
        highlightSelectionMatches(),
        lintGutter(),
        EditorState.tabSize.of(4),
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
        EditorView.domEventHandlers({
          mousedown(e, v) {
            if (!(e.ctrlKey || e.metaKey) || e.button !== 0) return false
            const pos = v.posAtCoords({ x: e.clientX, y: e.clientY })
            if (pos === null) return false
            e.preventDefault()
            void goToDefinition(pos)
            return true
          },
        }),
        keymap.of([
          { key: 'F12', run: (v) => (void goToDefinition(v.state.selection.main.head), true) },
          indentWithTab,
          ...closeBracketsKeymap,
          ...defaultKeymap,
          { key: 'Mod-d', run: selectNextOccurrence, preventDefault: true },
          ...historyKeymap,
          ...completionKeymap,
        ]),
        languageFor(path),
        syntaxHighlighting(highlight),
        theme,
        EditorView.contentAttributes.of({ 'aria-label': `${path} 편집기` }),
        EditorView.updateListener.of((u) => {
          if (u.docChanged && !u.transactions.some((t) => t.annotation(External))) onChangeRef.current?.(u.state.doc.toString())
        }),
      ],
    })
    const ed = new EditorView({ state, parent: host.current })
    view.current = ed
    return () => {
      ed.destroy()
      view.current = null
    }
    // value 는 처음 만들 때만 쓴다. 이후 입력은 편집기가 직접 관리한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, readOnly])

  useEffect(() => {
    const ed = view.current
    if (ed && ed.state.doc.toString() !== value) {
      ed.dispatch({ changes: { from: 0, to: ed.state.doc.length, insert: value }, annotations: External.of(true) })
    }
  }, [value])

  useEffect(() => {
    const ed = view.current
    if (!ed || !reveal) return
    const doc = ed.state.doc
    const starts = Array.from({ length: doc.lines }, (_, i) => doc.line(i + 1).from)
    const pos = posOf(starts, doc.length, reveal.line, reveal.column)
    ed.dispatch({ selection: { anchor: pos }, effects: EditorView.scrollIntoView(pos, { y: 'center' }) })
    ed.focus()
  }, [reveal])

  // Python 은 입력이 바뀔 때마다 구문 오류를 다시 찾는다(value 에 의존). 다른 언어는 서버가 준 밑줄만 그리고, 입력으로는 다시 그리지 않는다
  const isPython = path.endsWith('.py')
  const syntaxKey = isPython ? value : null
  useEffect(() => {
    const ed = view.current
    if (!ed) return
    const apply = () => {
      // 빌드·서버 결과가 이미 표시한 줄은 문법 오류를 겹쳐 그리지 않는다
      const local = isPython ? pythonSyntaxErrors(ed.state).filter((m) => !diagnostics.some((d) => d.line === m.line)) : []
      ed.dispatch(setDiagnostics(ed.state, toCm(ed.state, [...diagnostics, ...local])))
    }
    if (!isPython) {
      apply()
      return
    }
    const id = setTimeout(apply, SYNTAX_DELAY_MS)
    return () => clearTimeout(id)
  }, [diagnostics, path, isPython, syntaxKey])

  return <div ref={host} className="h-full min-h-0 overflow-hidden" />
}
