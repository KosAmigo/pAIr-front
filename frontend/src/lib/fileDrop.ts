/** 끌어다 놓은 파일 중 대상자 목록으로 쓸 수 있는 하나를 고른다 */
export type DropPick = { file: File; error?: undefined } | { file?: undefined; error: string }

export const DROP_MULTI_ERROR = '파일은 한 번에 하나만 놓을 수 있습니다.'
export const DROP_TYPE_ERROR = '.csv 또는 .xlsx 파일만 올릴 수 있습니다.'

const ALLOWED = /\.(csv|xlsx)$/i

export function pickDropFile(files: ArrayLike<File>): DropPick | null {
  if (files.length === 0) return null
  if (files.length > 1) return { error: DROP_MULTI_ERROR }
  const file = files[0]
  if (!ALLOWED.test(file.name)) return { error: DROP_TYPE_ERROR }
  return { file }
}

/** 끌고 있는 것이 파일인지(글자 끌기와 구분) */
export function hasFiles(types: ArrayLike<string> | undefined): boolean {
  return !!types && Array.from(types).includes('Files')
}
