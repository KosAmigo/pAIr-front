import { useState, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { cx } from '../../../components/cx'
import { useTaskVariants } from '../../../data/consoleTasks'
import { useTaskFiles } from '../../../data/taskReview'
import type { TaskLanguage } from '../../../api'
import { LANGUAGE_LABEL } from '../../../lib/taskLanguages'

const LANGS: TaskLanguage[] = ['java', 'python', 'cpp']
const isCase = (path: string) => /\.(in|out)$/.test(path)

/**
 * 시작 코드, 정답 칸 안의 언어 탭. Java 는 만들면서 나온 내용(children)을 그대로 보여 주고,
 * Python, C++ 는 번역된 언어판 과제의 파일을 읽어 보여 준다. 언어판이 아직 없으면 번역 중이라고 알린다.
 * 사례(.in/.out)는 모든 언어가 같이 쓰니 어느 탭에서나 같은 줄로 보인다.
 */
export function GenLanguageTabs({
  taskCode,
  part,
  ended,
  children,
}: {
  taskCode: string | null
  part: 'code' | 'answer'
  ended: boolean
  children: ReactNode
}) {
  const [lang, setLang] = useState<TaskLanguage>('java')
  const variants = useTaskVariants(taskCode ?? undefined)
  const variant = variants?.find((v) => v.language === lang)
  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="언어" className="flex w-fit gap-1 rounded-lg bg-panel-raised p-1">
        {LANGS.map((l) => {
          const have = l === 'java' || variants?.some((v) => v.language === l)
          return (
            <button
              key={l}
              type="button"
              role="tab"
              aria-selected={lang === l}
              onClick={() => setLang(l)}
              className={cx(
                'inline-flex h-8 min-w-[4.5rem] items-center justify-center gap-1 rounded-md px-3 text-[13px] font-bold transition-colors outline-none focus-visible:ring-4 focus-visible:ring-brand/30',
                lang === l ? 'bg-panel text-text shadow-sm' : 'text-text-muted hover:text-text',
              )}
            >
              {LANGUAGE_LABEL[l]}
              {!have && !ended && <Loader2 size={11} className="animate-spin motion-reduce:animate-none" aria-label="번역 중" />}
            </button>
          )
        })}
      </div>
      {lang === 'java' ? children : <VariantFiles code={variant?.id} part={part} ended={ended} />}
    </div>
  )
}

function VariantFiles({ code, part, ended }: { code: string | undefined; part: 'code' | 'answer'; ended: boolean }) {
  const files = useTaskFiles(code)
  if (!code)
    return (
      <p className="flex min-h-24 items-center justify-center text-[15px] font-semibold text-text-faint">
        {ended ? '이 언어판은 없어요' : '번역 중이에요'}
      </p>
    )
  if (files.state === 'loading') return <p className="flex min-h-24 items-center justify-center text-[14px] text-text-muted">불러오는 중</p>
  if (files.state !== 'ready')
    return <p className="flex min-h-24 items-center justify-center text-[14px] text-text-muted">파일을 불러오지 못했어요</p>
  const rows = files.data.filter((f) => (part === 'code' ? f.visibility === 'VISIBLE' : f.visibility === 'HIDDEN'))
  const cases = rows.filter((f) => isCase(f.path))
  const rest = rows.filter((f) => !isCase(f.path))
  const groups = [
    { label: part === 'code' ? '파일' : '정답, 오답, 다른 풀이 파일', items: rest },
    { label: '테스트 케이스', items: cases },
  ].filter((g) => g.items.length > 0)
  if (groups.length === 0) return <p className="text-[14px] text-text-muted">나온 내용이 아직 없어요.</p>
  return (
    <div className="flex flex-col gap-5">
      {groups.map((g) => (
        <div key={g.label}>
          <p className="border-b border-line pb-1 text-[12px] font-extrabold tracking-[0.04em] text-brand">{g.label}</p>
          <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-[15px] leading-7 break-keep text-text marker:text-text-faint">
            {g.items.map((f) => (
              <li key={f.path}>
                {f.path}
                {f.content != null && <span className="text-text-faint"> {f.content.length.toLocaleString('ko-KR')}자</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
