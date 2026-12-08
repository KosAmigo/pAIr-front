import { lazy, Suspense, useState } from 'react'
import { cx } from './cx'

// 마크다운 라이브러리는 리포트 같은 보는 화면에서만 필요하므로 따로 불러온다(메인 번들에 안 들어감)
const MarkdownBody = lazy(() => import('./MarkdownBody'))

/**
 * 마크다운 문서를 제목, 표, 목록이 있는 문서로 보여 준다. 작은 토글로 원문도 볼 수 있다.
 * testId 는 문서 본문에만 붙는다(토글 글자는 안 섞임).
 */
export function MarkdownView({
  source,
  testId,
  className,
  maxHeightClass = 'max-h-[560px]',
}: {
  source: string
  testId?: string
  className?: string
  maxHeightClass?: string
}) {
  const [raw, setRaw] = useState(false)
  return (
    <div className={cx('flex flex-col gap-2', className)}>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setRaw((v) => !v)}
          aria-pressed={raw}
          className="inline-flex min-h-8 w-[84px] cursor-pointer items-center justify-center rounded-md border border-line bg-panel px-2 text-[13px] font-semibold text-text-muted transition-colors duration-150 ease-out hover:bg-panel-raised hover:text-text focus-visible:outline-2 focus-visible:outline-brand"
        >
          {raw ? '문서로 보기' : '원문 보기'}
        </button>
      </div>
      <div className={cx(maxHeightClass, 'overflow-auto rounded-lg border border-line bg-panel-sunken px-5 py-4')}>
        {raw ? (
          <pre
            data-testid={testId ? `${testId}-raw` : undefined}
            className="font-mono text-[13px] leading-6 break-words whitespace-pre-wrap text-text"
          >
            {source}
          </pre>
        ) : (
          <div data-testid={testId}>
            <Suspense fallback={<p className="text-[15px] text-text-muted">문서를 불러오는 중이에요.</p>}>
              <MarkdownBody source={source} />
            </Suspense>
          </div>
        )}
      </div>
    </div>
  )
}
