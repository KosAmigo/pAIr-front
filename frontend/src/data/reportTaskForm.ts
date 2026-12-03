import { api } from '../api'
import { freshOnMount, queryKeys } from './queryKeys'

/** 리포트의 산출물 파일 내용(응시자가 낸 글). 못 불러오면 화면이 칸을 숨긴다 */
export const attemptFileQuery = (attemptId: string, path: string) => ({
  queryKey: queryKeys.attemptFile(attemptId, path),
  queryFn: async () => (await api.file(attemptId, path)).content,
  ...freshOnMount,
  retry: false,
})
