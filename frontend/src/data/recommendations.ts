// MMR 에 맞는 추천 과제 (GET /api/recommendations/tasks). 대시보드 오른쪽 위와 과제 화면 RECOMMENDED 가 같은 키를 쓴다
import { api } from '../api'
import { freshOnMount, queryKeys } from './queryKeys'

export const recommendationsQuery = {
  queryKey: queryKeys.recommendations,
  queryFn: () => api.recommendations(3),
  ...freshOnMount,
  retry: false,
}
