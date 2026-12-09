/** 마크다운 문서 파일인지(문서로 그려 줄 파일). 코드, csv 같은 파일은 원문 그대로 보인다 */
export const isMarkdownPath = (path: string) => /\.(md|markdown)$/i.test(path)
/** csv 파일인지(표로만 보여 줄 파일) */
export const isCsvPath = (path: string) => /\.csv$/i.test(path)
