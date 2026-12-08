import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

/**
 * 마크다운 본체. react-markdown 은 원시 HTML 을 해석하지 않으므로(rehype-raw 를 쓰지 않음) script 같은 태그는 화면에 나오지 않는다.
 * 링크는 새 창 + noopener, 이미지는 그림 대신 대체 글자만 보여 준다. 직접 쓰지 말고 MarkdownView(지연 로딩)로 쓴다.
 */
const parts: Components = {
  h1: ({ children }) => <h2 className="mt-6 mb-3 text-[22px] leading-8 font-bold break-keep text-text first:mt-0">{children}</h2>,
  h2: ({ children }) => <h3 className="mt-6 mb-2.5 text-[19px] leading-7 font-bold break-keep text-text first:mt-0">{children}</h3>,
  h3: ({ children }) => <h4 className="mt-5 mb-2 text-[16px] leading-7 font-bold break-keep text-text first:mt-0">{children}</h4>,
  h4: ({ children }) => <h5 className="mt-4 mb-1.5 text-[15px] leading-7 font-bold break-keep text-text first:mt-0">{children}</h5>,
  h5: ({ children }) => <h6 className="mt-4 mb-1.5 text-[15px] leading-7 font-bold break-keep text-text-muted first:mt-0">{children}</h6>,
  h6: ({ children }) => <h6 className="mt-4 mb-1.5 text-[15px] leading-7 font-bold break-keep text-text-muted first:mt-0">{children}</h6>,
  p: ({ children }) => <p className="my-2.5 text-[15px] leading-7 break-keep text-text first:mt-0 last:mb-0">{children}</p>,
  strong: ({ children }) => <strong className="font-bold text-text">{children}</strong>,
  ul: ({ children, className }) => (
    <ul
      className={`my-2.5 flex flex-col gap-1 text-[15px] leading-7 text-text ${className?.includes('contains-task-list') ? 'pl-1' : 'list-disc pl-5 marker:text-text-faint'}`}
    >
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-2.5 flex list-decimal flex-col gap-1 pl-5 text-[15px] leading-7 text-text marker:font-semibold marker:text-text-muted">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="break-keep">{children}</li>,
  input: ({ checked }) => (
    <input
      type="checkbox"
      checked={!!checked}
      disabled
      readOnly
      aria-label={checked ? '완료' : '미완료'}
      className="mr-2 align-middle accent-brand"
    />
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-3 border-l-[3px] border-line-strong bg-panel-sunken py-1 pr-3 pl-4 text-text-muted">{children}</blockquote>
  ),
  hr: () => <hr className="my-5 border-line" />,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand underline underline-offset-2">
      {children}
    </a>
  ),
  img: ({ alt }) => <span className="text-text-muted">{alt ? `[이미지: ${alt}]` : '[이미지]'}</span>,
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto rounded-lg border border-line">
      <table className="w-full border-collapse text-left text-[14px] leading-6">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-panel-raised">{children}</thead>,
  tr: ({ children }) => <tr className="border-b border-line last:border-b-0">{children}</tr>,
  th: ({ children, style }) => (
    <th style={style} className="px-3 py-2 font-bold break-keep text-text">
      {children}
    </th>
  ),
  td: ({ children, style }) => (
    <td style={style} className="px-3 py-2 align-top break-keep text-text">
      {children}
    </td>
  ),
  pre: ({ children }) => (
    <pre className="my-3 overflow-x-auto rounded-lg border border-line bg-panel-sunken p-3 font-mono text-[13px] leading-6 text-text">
      {children}
    </pre>
  ),
  code: ({ children, className }) =>
    className ? (
      <code className={className}>{children}</code>
    ) : (
      <code className="rounded-sm bg-panel-raised px-1 py-0.5 font-mono text-[13px] text-text">{children}</code>
    ),
}

export default function MarkdownBody({ source }: { source: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={parts}>
      {source}
    </ReactMarkdown>
  )
}
